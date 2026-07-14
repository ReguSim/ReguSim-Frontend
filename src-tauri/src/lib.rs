use rand::{rngs::OsRng, RngCore};
use serde::Serialize;
use std::{
    net::TcpListener,
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::Mutex,
};
use tauri::{Manager, RunEvent, State};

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
    fn bootstrap(&self) -> Result<LocalSession, String> {
        let _bootstrap_guard = self.bootstrap_lock.lock().map_err(lock_error)?;
        if let Some(session) = self.session.lock().map_err(lock_error)?.clone() {
            return Ok(session);
        }

        if let (Ok(origin), Ok(token)) = (
            std::env::var("REGUSIM_LOCAL_API_ORIGIN"),
            std::env::var("REGUSIM_SESSION_TOKEN"),
        ) {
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
        let mut command = Command::new(binary);
        command
            .arg("--host")
            .arg("127.0.0.1")
            .arg("--port")
            .arg(port.to_string())
            .env("REGUSIM_SESSION_TOKEN", &token)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000);
        }

        let child = command
            .spawn()
            .map_err(|error| format!("backend lokal gagal dijalankan: {error}"))?;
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
fn bootstrap_local_api(state: State<'_, RuntimeManager>) -> Result<LocalSession, String> {
    state.bootstrap()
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
