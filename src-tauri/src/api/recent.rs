use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use tauri::Manager;

const RECENT_FILE_NAME: &str = "recent.json";
const MAX_RECENT: usize = 8;

#[derive(Serialize, Deserialize, Default)]
struct RecentData {
    #[serde(default)]
    last_path: Option<String>,
    #[serde(default)]
    paths: Vec<String>,
    #[serde(default)]
    closed: bool,
}

#[derive(Serialize)]
pub struct RecentFile {
    pub path: String,
    pub exists: bool,
}

fn migrate(data: RecentData) -> Vec<String> {
    match (data.paths.is_empty(), data.last_path) {
        (true, Some(path)) => vec![path],
        _ => data.paths,
    }
}

pub fn read_mtime(path: &str) -> Option<SystemTime> {
    fs::metadata(path).and_then(|m| m.modified()).ok()
}

pub fn mtime_changed(stored: Option<SystemTime>, current: Option<SystemTime>) -> bool {
    stored != current
}

fn push_path(list: &mut Vec<String>, path: &str) {
    list.retain(|p| p != path);
    list.insert(0, path.to_string());
    list.truncate(MAX_RECENT);
}

fn get_recent_file_path(app_handle: &tauri::AppHandle) -> Option<PathBuf> {
    app_handle
        .path()
        .app_data_dir()
        .ok()
        .map(|dir| dir.join(RECENT_FILE_NAME))
}

fn read(app_handle: &tauri::AppHandle) -> (Vec<String>, bool) {
    let data = get_recent_file_path(app_handle)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|c| serde_json::from_str::<RecentData>(&c).ok())
        .unwrap_or_default();
    let closed = data.closed;
    (migrate(data), closed)
}

fn write(app_handle: &tauri::AppHandle, paths: Vec<String>, closed: bool) {
    if let Some(file_path) = get_recent_file_path(app_handle) {
        if let Some(parent) = file_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let data = RecentData {
            last_path: None,
            paths,
            closed,
        };
        if let Ok(json) = serde_json::to_string(&data) {
            let _ = fs::write(file_path, json);
        }
    }
}

pub fn save_recent_path(app_handle: &tauri::AppHandle, path: &str) {
    let (mut paths, _) = read(app_handle);
    push_path(&mut paths, path);
    write(app_handle, paths, false);
}

pub fn load_recent_path(app_handle: &tauri::AppHandle) -> Option<String> {
    let (paths, closed) = read(app_handle);
    if closed {
        return None;
    }
    paths.into_iter().find(|p| Path::new(p).is_file())
}

pub fn clear_recent_path(app_handle: &tauri::AppHandle) {
    let (paths, _) = read(app_handle);
    write(app_handle, paths, true);
}

pub fn list_recent(app_handle: &tauri::AppHandle) -> Vec<RecentFile> {
    read(app_handle)
        .0
        .into_iter()
        .map(|path| RecentFile {
            exists: Path::new(&path).is_file(),
            path,
        })
        .collect()
}

pub fn remove_recent_path(app_handle: &tauri::AppHandle, path: &str) {
    let (mut paths, closed) = read(app_handle);
    paths.retain(|p| p != path);
    write(app_handle, paths, closed);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn strs(v: &[&str]) -> Vec<String> {
        v.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn mtime_changed_compares_stored_and_current() {
        let t = SystemTime::UNIX_EPOCH;
        let later = t + std::time::Duration::from_secs(1);
        assert!(!mtime_changed(Some(t), Some(t)));
        assert!(mtime_changed(Some(t), Some(later)));
        assert!(mtime_changed(Some(t), None));
        assert!(mtime_changed(None, Some(t)));
        assert!(!mtime_changed(None, None));
    }

    #[test]
    fn push_puts_newest_first() {
        let mut l = strs(&["a"]);
        push_path(&mut l, "b");
        assert_eq!(l, strs(&["b", "a"]));
    }

    #[test]
    fn push_dedupes_and_moves_to_front() {
        let mut l = strs(&["a", "b", "c"]);
        push_path(&mut l, "c");
        assert_eq!(l, strs(&["c", "a", "b"]));
    }

    #[test]
    fn push_caps_at_max() {
        let mut l = Vec::new();
        for i in 0..12 {
            push_path(&mut l, &i.to_string());
        }
        assert_eq!(l.len(), MAX_RECENT);
        assert_eq!(l[0], "11");
        assert_eq!(l[MAX_RECENT - 1], "4");
    }

    #[test]
    fn migrate_old_single_path() {
        let data: RecentData = serde_json::from_str(r#"{"last_path":"x.http"}"#).unwrap();
        assert_eq!(migrate(data), strs(&["x.http"]));
    }

    #[test]
    fn migrate_old_empty() {
        let data: RecentData = serde_json::from_str(r#"{"last_path":null}"#).unwrap();
        assert!(migrate(data).is_empty());
    }

    #[test]
    fn migrate_prefers_new_list() {
        let data: RecentData =
            serde_json::from_str(r#"{"last_path":"x","paths":["a","b"]}"#).unwrap();
        assert_eq!(migrate(data), strs(&["a", "b"]));
    }
}
