use rand::{rngs::OsRng, RngCore};
use serde::Serialize;
use serde_json::Value;
use std::{
    io::{Read, Write},
    net::{IpAddr, Ipv4Addr, SocketAddr, TcpListener, TcpStream},
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager, RunEvent, State};

const BACKEND_READY_TIMEOUT: Duration = Duration::from_secs(15);
const BACKEND_READY_INTERVAL: Duration = Duration::from_millis(100);
const BACKEND_READY_STABILITY_INTERVAL: Duration = Duration::from_millis(200);
// `/runtime` may spend up to 1.5 seconds probing an explicitly configured
// local Ollama runtime. Leave enough headroom for that bounded probe and JSON
// response without weakening the overall 15-second bootstrap deadline.
const BACKEND_PROBE_TIMEOUT: Duration = Duration::from_secs(3);
const MAX_RUNTIME_RESPONSE_BYTES: u64 = 1024 * 1024;
const EXPECTED_API_CONTRACT_VERSION: &str = "2026-07-14.v1";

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

        #[cfg(debug_assertions)]
        {
            if let (Ok(origin), Ok(token)) = (
                std::env::var("REGUSIM_LOCAL_API_ORIGIN"),
                std::env::var("REGUSIM_SESSION_TOKEN"),
            ) {
                let port = validate_external_session(&origin, &token)?;
                probe_authenticated_runtime(port, &token, false).map_err(|error| {
                    format!("session backend debug gagal diverifikasi: {error}")
                })?;
                let session = LocalSession {
                    origin,
                    token,
                    managed_sidecar: false,
                };
                *self.session.lock().map_err(lock_error)? = Some(session.clone());
                return Ok(session);
            }
        }

        // Keep the reservation alive while resolving paths and preparing the command.
        // It is released immediately before spawn; authenticated readiness below still
        // rejects a wrong process or incompatible API on the selected port.
        let port_reservation = reserve_loopback_port()?;
        let port = port_reservation
            .local_addr()
            .map_err(|error| format!("alamat port loopback tidak tersedia: {error}"))?
            .port();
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
            .env("REGUSIM_ALLOWED_ORIGINS", managed_allowed_origins())
            .env_remove("REGUSIM_LOCAL_TOKEN")
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000);
        }

        drop(port_reservation);
        let mut child = command
            .spawn()
            .map_err(|error| format!("backend lokal gagal dijalankan: {error}"))?;
        if let Err(error) = wait_for_backend(&mut child, port, &token) {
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

fn reserve_loopback_port() -> Result<TcpListener, String> {
    TcpListener::bind(("127.0.0.1", 0))
        .map_err(|error| format!("port loopback tidak tersedia: {error}"))
}

fn generate_session_token() -> String {
    let mut bytes = [0_u8; 32];
    OsRng.fill_bytes(&mut bytes);
    bytes.iter().map(|byte| format!("{byte:02x}")).collect()
}

#[cfg(debug_assertions)]
fn validate_external_session(origin: &str, token: &str) -> Result<u16, String> {
    let port = origin
        .strip_prefix("http://127.0.0.1:")
        .and_then(|value| value.parse::<u16>().ok());
    let port = port.ok_or_else(|| {
        "REGUSIM_LOCAL_API_ORIGIN harus berupa origin HTTP 127.0.0.1 tanpa path".to_string()
    })?;
    if token.len() < 32 {
        return Err("REGUSIM_SESSION_TOKEN harus memiliki minimal 32 karakter".to_string());
    }
    Ok(port)
}

fn wait_for_backend(child: &mut Child, port: u16, token: &str) -> Result<(), String> {
    let started_at = Instant::now();
    let mut last_probe_error = "listener belum tersedia".to_string();
    loop {
        if let Some(status) = child
            .try_wait()
            .map_err(|error| format!("status backend lokal tidak dapat dibaca: {error}"))?
        {
            return Err(format!(
                "backend lokal berhenti sebelum siap dengan status {status}"
            ));
        }
        match probe_authenticated_runtime(port, token, true) {
            Ok(()) => {
                // A second authenticated probe plus a live-child check prevents a
                // transient listener from being accepted as the managed sidecar.
                thread::sleep(BACKEND_READY_STABILITY_INTERVAL);
                if let Some(status) = child
                    .try_wait()
                    .map_err(|error| format!("status backend lokal tidak dapat dibaca: {error}"))?
                {
                    return Err(format!(
                        "backend lokal berhenti setelah readiness awal dengan status {status}"
                    ));
                }
                probe_authenticated_runtime(port, token, true)?;
                return Ok(());
            }
            Err(error) => last_probe_error = error,
        }
        if started_at.elapsed() >= BACKEND_READY_TIMEOUT {
            return Err(format!(
                "backend lokal tidak siap dalam 15 detik: {last_probe_error}"
            ));
        }
        thread::sleep(BACKEND_READY_INTERVAL);
    }
}

fn probe_authenticated_runtime(
    port: u16,
    token: &str,
    require_production: bool,
) -> Result<(), String> {
    let address = SocketAddr::new(IpAddr::V4(Ipv4Addr::LOCALHOST), port);
    let mut stream = TcpStream::connect_timeout(&address, BACKEND_PROBE_TIMEOUT)
        .map_err(|_| "listener runtime belum menerima koneksi".to_string())?;
    stream
        .set_read_timeout(Some(BACKEND_PROBE_TIMEOUT))
        .map_err(|_| "timeout baca runtime tidak dapat dikonfigurasi".to_string())?;
    stream
        .set_write_timeout(Some(BACKEND_PROBE_TIMEOUT))
        .map_err(|_| "timeout tulis runtime tidak dapat dikonfigurasi".to_string())?;
    let request = format!(
        "GET /runtime HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nAccept: application/json\r\nx-regusim-token: {token}\r\nConnection: close\r\n\r\n"
    );
    stream
        .write_all(request.as_bytes())
        .map_err(|_| "request readiness runtime gagal dikirim".to_string())?;
    let mut response = Vec::new();
    stream
        .take(MAX_RUNTIME_RESPONSE_BYTES + 1)
        .read_to_end(&mut response)
        .map_err(|_| "response readiness runtime gagal dibaca".to_string())?;
    if response.len() as u64 > MAX_RUNTIME_RESPONSE_BYTES {
        return Err("response readiness runtime melebihi batas".to_string());
    }
    validate_runtime_http_response(&response, require_production)
}

fn validate_runtime_http_response(
    response: &[u8],
    require_production: bool,
) -> Result<(), String> {
    let separator = b"\r\n\r\n";
    let header_end = response
        .windows(separator.len())
        .position(|window| window == separator)
        .ok_or_else(|| "response readiness runtime tidak memiliki header HTTP lengkap".to_string())?;
    let header = std::str::from_utf8(&response[..header_end])
        .map_err(|_| "header readiness runtime bukan UTF-8".to_string())?;
    let status = header.lines().next().unwrap_or_default();
    if !(status.starts_with("HTTP/1.1 200 ") || status.starts_with("HTTP/1.0 200 ")) {
        return Err("endpoint /runtime tidak mengembalikan HTTP 200".to_string());
    }
    if header
        .lines()
        .any(|line| line.eq_ignore_ascii_case("transfer-encoding: chunked"))
    {
        return Err("response readiness chunked tidak didukung".to_string());
    }
    validate_runtime_body(
        &response[header_end + separator.len()..],
        require_production,
    )
}

fn validate_runtime_body(body: &[u8], require_production: bool) -> Result<(), String> {
    let runtime: Value = serde_json::from_slice(body)
        .map_err(|_| "response /runtime bukan JSON yang valid".to_string())?;
    let envelope_contract = runtime
        .get("apiContractVersion")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let runtime_contract = runtime
        .pointer("/data/apiContractVersion")
        .and_then(Value::as_str)
        .unwrap_or_default();
    if envelope_contract != EXPECTED_API_CONTRACT_VERSION
        || runtime_contract != EXPECTED_API_CONTRACT_VERSION
    {
        return Err(format!(
            "API contract backend tidak cocok; desktop memerlukan {EXPECTED_API_CONTRACT_VERSION}"
        ));
    }
    let mode = runtime.pointer("/data/mode").and_then(Value::as_str);
    let valid_mode = if require_production {
        mode == Some("production")
    } else {
        mode == Some("development") || mode == Some("production")
    };
    if !valid_mode
        || runtime
            .pointer("/data/security/loopbackOnly")
            .and_then(Value::as_bool)
            != Some(true)
        || runtime
            .pointer("/data/security/tokenRequired")
            .and_then(Value::as_bool)
            != Some(true)
        || runtime
            .pointer("/data/security/telemetryEnabled")
            .and_then(Value::as_bool)
            != Some(false)
    {
        return Err("runtime backend tidak memenuhi boundary keamanan lokal".to_string());
    }
    Ok(())
}

fn managed_allowed_origins() -> &'static str {
    #[cfg(debug_assertions)]
    {
        "http://127.0.0.1:1420,http://localhost:1420,http://tauri.localhost,tauri://localhost"
    }
    #[cfg(all(not(debug_assertions), target_os = "windows"))]
    {
        "http://tauri.localhost"
    }
    #[cfg(all(not(debug_assertions), not(target_os = "windows")))]
    {
        "tauri://localhost"
    }
}

fn resolve_sidecar_binary() -> Result<PathBuf, String> {
    #[cfg(debug_assertions)]
    {
        if let Ok(path) = std::env::var("REGUSIM_LOCAL_API_BIN") {
            return Ok(PathBuf::from(path));
        }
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

#[cfg(test)]
mod tests {
    use super::{validate_runtime_body, EXPECTED_API_CONTRACT_VERSION};

    #[test]
    fn accepts_exact_authenticated_production_runtime_shape() {
        let body = format!(
            r#"{{"apiContractVersion":"{0}","data":{{"apiContractVersion":"{0}","mode":"production","security":{{"loopbackOnly":true,"tokenRequired":true,"telemetryEnabled":false}}}}}}"#,
            EXPECTED_API_CONTRACT_VERSION
        );
        assert!(validate_runtime_body(body.as_bytes(), true).is_ok());
    }

    #[test]
    fn rejects_contract_drift_and_non_production_runtime() {
        let drifted = br#"{"apiContractVersion":"other","data":{"apiContractVersion":"other","mode":"production","security":{"loopbackOnly":true,"tokenRequired":true}}}"#;
        assert!(validate_runtime_body(drifted, true).is_err());
        let development = format!(
            r#"{{"apiContractVersion":"{0}","data":{{"apiContractVersion":"{0}","mode":"development","security":{{"loopbackOnly":true,"tokenRequired":true,"telemetryEnabled":false}}}}}}"#,
            EXPECTED_API_CONTRACT_VERSION
        );
        assert!(validate_runtime_body(development.as_bytes(), true).is_err());
        assert!(validate_runtime_body(development.as_bytes(), false).is_ok());

        let telemetry_enabled = format!(
            r#"{{"apiContractVersion":"{0}","data":{{"apiContractVersion":"{0}","mode":"production","security":{{"loopbackOnly":true,"tokenRequired":true,"telemetryEnabled":true}}}}}}"#,
            EXPECTED_API_CONTRACT_VERSION
        );
        assert!(validate_runtime_body(telemetry_enabled.as_bytes(), true).is_err());
    }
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
