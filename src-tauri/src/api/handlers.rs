use crate::api::recent;
use crate::api::state::AppState;
use crate::domain::curl;
use crate::domain::executor::build_client;
use crate::domain::load_test::LoadTestProgress;
use crate::domain::load_test::{run_load_test, LoadTestConfig, LoadTestResult};
use crate::domain::models::HttpRequest;
use crate::domain::runner::{run_request, RunReport};
use crate::parser::env;
use crate::parser::http_file::{HttpFile, NamedRequest, RequestGroup};
use crate::parser::variables::VariableScope;
use indexmap::IndexMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{Emitter, Manager, State};
use uuid::Uuid;

fn auto_save(state: &State<AppState>) -> Result<(), String> {
    let path = state.current_path.lock().unwrap();
    let file = state.current_file.lock().unwrap();

    if let (Some(path), Some(file)) = (path.as_ref(), file.as_ref()) {
        let content = file.to_http_string();
        fs::write(path, content).map_err(|e| e.to_string())?;
        *state.file_mtime.lock().unwrap() = recent::read_mtime(path);
    }
    Ok(())
}

fn reset_session_state(state: &State<AppState>) {
    state.runtime_variables.lock().unwrap().clear();
    *state.environment.lock().unwrap() = None;
    *state.last_removed.lock().unwrap() = None;
}

#[tauri::command]
pub fn load_http_file(
    path: String,
    app_handle: tauri::AppHandle,
    state: State<AppState>,
) -> Result<(), String> {
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let http_file = HttpFile::parse(&content);
    *state.current_file.lock().unwrap() = Some(http_file);
    *state.current_path.lock().unwrap() = Some(path.clone());
    *state.file_mtime.lock().unwrap() = recent::read_mtime(&path);
    reset_session_state(&state);

    recent::save_recent_path(&app_handle, &path);

    Ok(())
}

#[tauri::command]
pub fn restore_recent_file(app_handle: tauri::AppHandle, state: State<AppState>) -> Option<String> {
    let path = recent::load_recent_path(&app_handle)?;

    let content = fs::read_to_string(&path).ok()?;
    let http_file = HttpFile::parse(&content);

    *state.current_file.lock().unwrap() = Some(http_file);
    *state.current_path.lock().unwrap() = Some(path.clone());
    *state.file_mtime.lock().unwrap() = recent::read_mtime(&path);
    reset_session_state(&state);

    Some(path)
}

#[tauri::command]
pub fn get_recent_files(app_handle: tauri::AppHandle) -> Vec<recent::RecentFile> {
    recent::list_recent(&app_handle)
}

#[tauri::command]
pub fn remove_recent_file(app_handle: tauri::AppHandle, path: String) {
    recent::remove_recent_path(&app_handle, &path);
}

#[tauri::command]
pub fn create_http_file(
    path: String,
    app_handle: tauri::AppHandle,
    state: State<AppState>,
) -> Result<(), String> {
    if !Path::new(&path).exists() {
        fs::write(&path, "").map_err(|e| e.to_string())?;
    }
    load_http_file(path, app_handle, state)
}

#[tauri::command]
pub fn clear_recent_file(app_handle: tauri::AppHandle) {
    recent::clear_recent_path(&app_handle);
}

#[tauri::command]
pub fn save_http_file(path: String, state: State<AppState>) -> Result<(), String> {
    let file = state.current_file.lock().unwrap();
    let content = file.as_ref().ok_or("No file loaded")?.to_http_string();

    fs::write(&path, content).map_err(|e| e.to_string())?;
    if state.current_path.lock().unwrap().as_deref() == Some(path.as_str()) {
        *state.file_mtime.lock().unwrap() = recent::read_mtime(&path);
    }
    Ok(())
}

#[tauri::command]
pub fn check_file_changed(state: State<AppState>) -> bool {
    let path = state.current_path.lock().unwrap();
    let Some(path) = path.as_deref() else {
        return false;
    };
    recent::mtime_changed(*state.file_mtime.lock().unwrap(), recent::read_mtime(path))
}

#[tauri::command]
pub fn reload_file(state: State<AppState>) -> Result<(), String> {
    let path = state
        .current_path
        .lock()
        .unwrap()
        .clone()
        .ok_or("No file loaded")?;
    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;
    *state.current_file.lock().unwrap() = Some(HttpFile::parse(&content));
    *state.file_mtime.lock().unwrap() = recent::read_mtime(&path);
    *state.last_removed.lock().unwrap() = None;
    Ok(())
}

#[tauri::command]
pub async fn execute_request(
    request_id: Uuid,
    state: State<'_, AppState>,
) -> Result<RunReport, String> {
    let (named, mut scope, base_dir) = {
        let file = state.current_file.lock().unwrap();
        let http_file = file.as_ref().ok_or("No file loaded")?;
        let named = http_file
            .groups
            .iter()
            .flat_map(|g| g.requests.iter())
            .find(|r| r.id == request_id)
            .ok_or("Request not found")?
            .clone();

        let path = state
            .current_path
            .lock()
            .unwrap()
            .clone()
            .map(PathBuf::from);
        let environment = state.environment.lock().unwrap().clone();
        let scope = VariableScope {
            file: http_file.variables.clone(),
            env: path
                .as_deref()
                .map(|p| env::load(p, environment.as_deref()))
                .unwrap_or_default(),
            cli: IndexMap::new(),
            runtime: state.runtime_variables.lock().unwrap().clone(),
        };
        let base_dir = path
            .as_deref()
            .and_then(Path::parent)
            .map(Path::to_path_buf)
            .unwrap_or_default();
        (named, scope, base_dir)
    };

    let (report, runtime) = tokio::task::spawn_blocking(move || {
        let client = build_client(&named.request).map_err(|e| e.to_string())?;
        let report = run_request(&named, &mut scope, &client, &base_dir);
        Ok::<_, String>((report, scope.runtime))
    })
    .await
    .map_err(|e| e.to_string())??;

    *state.runtime_variables.lock().unwrap() = runtime;
    Ok(report)
}

#[tauri::command]
pub fn get_runtime_variables(state: State<AppState>) -> IndexMap<String, String> {
    state.runtime_variables.lock().unwrap().clone()
}

#[tauri::command]
pub fn clear_runtime_variables(state: State<AppState>) {
    state.runtime_variables.lock().unwrap().clear();
}

#[tauri::command]
pub fn get_environment_variables(state: State<AppState>) -> IndexMap<String, String> {
    let environment = state.environment.lock().unwrap().clone();
    state
        .current_path
        .lock()
        .unwrap()
        .as_deref()
        .map(|p| env::load(Path::new(p), environment.as_deref()))
        .unwrap_or_default()
}

#[tauri::command]
pub fn get_environments(state: State<AppState>) -> Vec<String> {
    state
        .current_path
        .lock()
        .unwrap()
        .as_deref()
        .map(|p| env::discover(Path::new(p)))
        .unwrap_or_default()
}

#[tauri::command]
pub fn set_environment(name: Option<String>, state: State<AppState>) {
    *state.environment.lock().unwrap() = name;
}

#[tauri::command]
pub fn create_group(name: Option<String>, state: State<AppState>) -> Result<Uuid, String> {
    let id = Uuid::new_v4();
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        let group = RequestGroup {
            id: id,
            name,
            requests: Vec::new(),
        };

        http_file.groups.push(group);
    }

    auto_save(&state)?;
    Ok(id)
}

#[tauri::command]
pub fn rename_group(
    group_id: Uuid,
    new_name: String,
    state: State<AppState>,
) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        let group = http_file
            .groups
            .iter_mut()
            .find(|g| g.id == group_id)
            .ok_or("Group not found")?;

        group.name = if new_name.is_empty() {
            None
        } else {
            Some(new_name)
        };
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn delete_group(group_id: Uuid, state: State<AppState>) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;
        let removed = http_file.remove_group(group_id).ok_or("Group not found")?;
        *state.last_removed.lock().unwrap() = Some(removed);
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn get_all_requests(state: State<AppState>) -> Result<Vec<RequestGroup>, String> {
    let file = state.current_file.lock().unwrap();
    let http_file = file.as_ref().ok_or("No file loaded")?;

    Ok(http_file.groups.clone())
}

#[tauri::command]
pub fn create_request(
    group_id: Option<Uuid>,
    name: String,
    method: String,
    url: String,
    state: State<AppState>,
) -> Result<Uuid, String> {
    let request_id = Uuid::new_v4();

    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        let group = match group_id {
            Some(id) => http_file
                .groups
                .iter_mut()
                .find(|g| g.id == id)
                .ok_or("Group not found")?,
            None => http_file.ungrouped_mut(),
        };

        let request = HttpRequest::new(method, url);

        group.requests.push(NamedRequest {
            id: request_id,
            name,
            comments: Vec::new(),
            checks: Vec::new(),
            captures: Vec::new(),
            check_errors: Vec::new(),
            request,
        });
    }

    auto_save(&state)?;
    Ok(request_id)
}

#[tauri::command]
pub fn rename_request(
    request_id: Uuid,
    new_name: String,
    state: State<AppState>,
) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        let named_req = http_file
            .groups
            .iter_mut()
            .flat_map(|g| g.requests.iter_mut())
            .find(|r| r.id == request_id)
            .ok_or("Request not found")?;

        named_req.name = new_name;
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn update_request(
    request_id: Uuid,
    request: HttpRequest,
    checks: Vec<String>,
    captures: Vec<String>,
    state: State<AppState>,
) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        let mut found = false;
        for group in &mut http_file.groups {
            if let Some(named_req) = group.requests.iter_mut().find(|r| r.id == request_id) {
                named_req.request = request;
                named_req.set_directives(&checks, &captures);
                found = true;
                break;
            }
        }

        if !found {
            return Err("Request not found".to_string());
        }
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn move_request(
    from_group_id: Option<Uuid>,
    request_id: Uuid,
    to_group_id: Option<Uuid>,
    state: State<AppState>,
) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        let request = {
            let source_group = match from_group_id {
                Some(id) => http_file.groups.iter_mut().find(|g| g.id == id),
                None => http_file.groups.iter_mut().find(|g| g.name.is_none()),
            }
            .ok_or("Source group not found")?;

            let pos = source_group
                .requests
                .iter()
                .position(|r| r.id == request_id)
                .ok_or("Request not found")?;

            source_group.requests.remove(pos)
        };

        let target_group = match to_group_id {
            Some(id) => http_file
                .groups
                .iter_mut()
                .find(|g| g.id == id)
                .ok_or("Target group not found")?,
            None => http_file.ungrouped_mut(),
        };

        target_group.requests.push(request);
        target_group
            .requests
            .sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn delete_request(request_id: Uuid, state: State<AppState>) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;
        let removed = http_file
            .remove_request(request_id)
            .ok_or("Request not found")?;
        *state.last_removed.lock().unwrap() = Some(removed);
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn undo_delete(state: State<AppState>) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;
        let removed = state
            .last_removed
            .lock()
            .unwrap()
            .take()
            .ok_or("Nothing to undo")?;
        http_file.restore(removed);
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn get_all_variables(state: State<AppState>) -> Result<IndexMap<String, String>, String> {
    let file = state.current_file.lock().unwrap();
    let http_file = file.as_ref().ok_or("No file loaded")?;

    Ok(http_file.variables.clone())
}

#[tauri::command]
pub fn add_variable(key: String, value: String, state: State<AppState>) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;
        http_file.variables.insert(key, value);
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn update_variable(key: String, value: String, state: State<AppState>) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        http_file.variables.insert(key, value);
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub fn delete_variable(key: String, state: State<AppState>) -> Result<(), String> {
    {
        let mut file = state.current_file.lock().unwrap();
        let http_file = file.as_mut().ok_or("No file loaded")?;

        http_file
            .variables
            .shift_remove(&key)
            .ok_or("Variable not found")?;
    }

    auto_save(&state)?;
    Ok(())
}

#[tauri::command]
pub async fn execute_load_test(
    app_handle: tauri::AppHandle,
    request_id: Uuid,
    total_requests: usize,
    duration_secs: Option<u64>,
    concurrent: usize,
    state: State<'_, AppState>,
) -> Result<LoadTestResult, String> {
    let request = {
        let file = state.current_file.lock().unwrap();
        let http_file = file.as_ref().ok_or("No file loaded")?;
        let named_req = http_file
            .groups
            .iter()
            .flat_map(|g| g.requests.iter())
            .find(|r| r.id == request_id)
            .ok_or("Request not found")?;
        http_file.apply_variables(named_req.request.clone())
    };

    let config = LoadTestConfig {
        total_requests,
        duration_secs,
        concurrent,
    };

    let cancel = Arc::new(AtomicBool::new(false));
    *state.load_test_cancel.lock().unwrap() = Some(Arc::clone(&cancel));
    let window = app_handle.get_webview_window("main");

    let result = tokio::task::spawn_blocking(move || {
        run_load_test(
            request,
            config,
            cancel,
            Some(move |p: LoadTestProgress| {
                if let Some(ref w) = window {
                    let _ = w.emit("load-test-progress", &p);
                }
            }),
        )
    })
    .await
    .map_err(|e| e.to_string())?;

    *state.load_test_cancel.lock().unwrap() = None;
    result
}

#[tauri::command]
pub fn cancel_load_test(state: State<AppState>) {
    if let Some(flag) = state.load_test_cancel.lock().unwrap().as_ref() {
        flag.store(true, Ordering::Relaxed);
    }
}

fn relative_to(base: &Path, target: &Path) -> String {
    let base: Vec<_> = base.components().collect();
    let target: Vec<_> = target.components().collect();
    let common = base.iter().zip(&target).take_while(|(a, b)| a == b).count();
    if common == 0 {
        return target
            .iter()
            .collect::<PathBuf>()
            .to_string_lossy()
            .replace('\\', "/");
    }
    let mut parts: Vec<String> = Vec::new();
    if common == base.len() {
        parts.push(".".into());
    }
    parts.extend(std::iter::repeat("..".to_string()).take(base.len() - common));
    parts.extend(
        target[common..]
            .iter()
            .map(|c| c.as_os_str().to_string_lossy().into_owned()),
    );
    parts.join("/")
}

#[tauri::command]
pub fn relative_path(path: String, state: State<AppState>) -> Result<String, String> {
    let current = state.current_path.lock().unwrap();
    let dir = current
        .as_deref()
        .and_then(|p| Path::new(p).parent())
        .ok_or("No file loaded")?;
    Ok(relative_to(dir, Path::new(&path)))
}

#[tauri::command]
pub fn request_to_curl(request_id: Uuid, state: State<AppState>) -> Result<String, String> {
    let file = state.current_file.lock().unwrap();
    let http_file = file.as_ref().ok_or("No file loaded")?;
    let named = http_file
        .groups
        .iter()
        .flat_map(|g| g.requests.iter())
        .find(|r| r.id == request_id)
        .ok_or("Request not found")?;
    Ok(curl::to_curl(&named.request))
}

#[tauri::command]
pub fn import_curl(
    command: String,
    group_id: Option<Uuid>,
    name: String,
    state: State<AppState>,
) -> Result<Uuid, String> {
    let request = curl::from_curl(&command)?;
    let id = create_request(
        group_id,
        name,
        request.method.clone(),
        request.url.clone(),
        state.clone(),
    )?;
    update_request(id, request, Vec::new(), Vec::new(), state)?;
    Ok(id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn relative_paths_are_relative_to_the_http_file_dir() {
        let base = Path::new("/work/api");
        assert_eq!(
            relative_to(base, Path::new("/work/api/data/a.json")),
            "./data/a.json"
        );
        assert_eq!(
            relative_to(base, Path::new("/work/other/a.json")),
            "../other/a.json"
        );
    }
}
