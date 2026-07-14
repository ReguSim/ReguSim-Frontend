use rand::{rngs::OsRng, RngCore};
use serde::Serialize;
use std::{
    net::{TcpListener, TcpStream},
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager, RunEvent, State};

const BACKEND_READY_TIMEOUT: Duration = Duration::from_secs(15);
const BACKEND_READY_INTERVAL: Duration = Duration::from_millis(100);

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LocalSession {
    origin: String,
    token: String,
    managed_sidecar: bool,
}

#[derive(Default)]
struct RuntimeManager {
    bootstrap_lock: Mutex<()>,
    child: Mutex<Option<Child>>,
    session: Mutex<Option<LocalSession>>,
}

impl RuntimeManager {
    fn bootstrap(&self, app: &AppHandle) -> Result<LocalSession, String> {
        let _bootstrap_guard = self.bootstrap_lock.lock().map_err(lock_error)?;
        if let Some(session) = self.session.lock().map_err(lock_error)?.clone() {
            return Ok(session);
        }

        if let (Ok(origin), Ok(token)) = (
            std::env::var("REGUSIM_LOCAL_API_ORIGIN"),
            std::env::var("REGUSIM_SESSION_TOKEN"),
        ) {
            validate_external_session(&origin, &token)?;
            let session = LocalSession {
                origin,
                token,
                managed_sidecar: false,
            };
            *self.session.lock().map_err(lock_error)? = Some(session.clone());
            return Ok(session);
        }

        let port = reserve_loopback_port()?;
        let token = generate_session_token();
        let binary = resolve_sidecar_binary()?;
        let data_directory = app
            .path()
            .app_data_dir()
            .map_err(|error| format!("direktori data aplikasi tidak tersedia: {error}"))?;
        let mut command = Command::new(binary);
        command
            .env("NODE_ENV", "production")
            .env("REGUSIM_HOST", "127.0.0.1")
            .env("REGUSIM_PORT", port.to_string())
            .env("REGUSIM_SESSION_TOKEN", &token)
            .env("REGUSIM_DATA_DIR", data_directory)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000);
        }

        let mut child = command
            .spawn()
            .map_err(|error| format!("backend lokal gagal dijalankan: {error}"))?;
        if let Err(error) = wait_for_backend(&mut child, port) {
            let _ = child.kill();
            let _ = child.wait();
            return Err(error);
        }
        *self.child.lock().map_err(lock_error)? = Some(child);

        let session = LocalSession {
            origin: format!("http://127.0.0.1:{port}"),
            token,
            managed_sidecar: true,
        };
        *self.session.lock().map_err(lock_error)? = Some(session.clone());
        Ok(session)
    }

    fn stop(&self) {
        if let Ok(mut child_guard) = self.child.lock() {
            if let Some(child) = child_guard.as_mut() {
                let _ = child.kill();
                let _ = child.wait();
            }
            *child_guard = None;
        }
    }
}

fn lock_error<T>(error: std::sync::PoisonError<T>) -> String {
    format!("runtime state tidak tersedia: {error}")
}

fn reserve_loopback_port() -> Result<u16, String> {
    TcpListener::bind(("127.0.0.1", 0))
        .and_then(|listener| listener.local_addr())
        .map(|address| address.port())
        .map_err(|error| format!("port loopback tidak tersedia: {error}"))
}

fn generate_session_token() -> String {
    let mut bytes = [0_u8; 32];
    OsRng.fill_bytes(&mut bytes);
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

fn validate_external_session(origin: &str, token: &str) -> Result<(), String> {
    let port = origin
        .strip_prefix("http://127.0.0.1:")
        .and_then(|value| value.parse::<u16>().ok());
    if port.is_none() {
        return Err(
            "REGUSIM_LOCAL_API_ORIGIN harus berupa origin HTTP 127.0.0.1 tanpa path".to_string(),
        );
    }
    if token.len() < 32 {
        return Err("REGUSIM_SESSION_TOKEN harus memiliki minimal 32 karakter".to_string());
    }
    Ok(())
}

fn wait_for_backend(child: &mut Child, port: u16) -> Result<(), String> {
    let started_at = Instant::now();
    loop {
        if TcpStream::connect(("127.0.0.1", port)).is_ok() {
            return Ok(());
        }
        if let Some(status) = child
            .try_wait()
            .map_err(|error| format!("status backend lokal tidak dapat dibaca: {error}"))?
        {
            return Err(format!(
                "backend lokal berhenti sebelum siap dengan status {status}"
            ));
        }
        if started_at.elapsed() >= BACKEND_READY_TIMEOUT {
            return Err("backend lokal tidak siap dalam 15 detik".to_string());
        }
        thread::sleep(BACKEND_READY_INTERVAL);
    }
}

fn resolve_sidecar_binary() -> Result<PathBuf, String> {
    if let Ok(path) = std::env::var("REGUSIM_LOCAL_API_BIN") {
        return Ok(PathBuf::from(path));
    }

    let executable = std::env::current_exe()
        .map_err(|error| format!("lokasi aplikasi tidak ditemukan: {error}"))?;
    let directory = executable
        .parent()
        .ok_or_else(|| "direktori aplikasi tidak ditemukan".to_string())?;
    let file_name = if cfg!(target_os = "windows") {
        "regusim-local-api.exe"
    } else {
        "regusim-local-api"
    };
    Ok(directory.join(file_name))
}

#[tauri::command]
fn bootstrap_local_api(
    app: AppHandle,
    state: State<'_, RuntimeManager>,
) -> Result<LocalSession, String> {
    state.bootstrap(&app)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .manage(RuntimeManager::default())
        .invoke_handler(tauri::generate_handler![bootstrap_local_api])
        .build(tauri::generate_context!())
        .expect("failed to build ReguSim NewGen");

    app.run(|app_handle, event| {
        if matches!(event, RunEvent::Exit | RunEvent::ExitRequested { .. }) {
            app_handle.state::<RuntimeManager>().stop();
        }
    });
}
