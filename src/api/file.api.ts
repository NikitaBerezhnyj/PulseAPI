import { invoke } from "@tauri-apps/api/tauri";

export function loadHttpFile(path: string) {
  return invoke<void>("load_http_file", { path });
}

export function saveHttpFile(path: string) {
  return invoke<void>("save_http_file", { path });
}

export function tryRestoreRecentFile() {
  return invoke<string | null>("restore_recent_file");
}

export function clearRecentFile() {
  return invoke<void>("clear_recent_file");
}

export function relativePath(path: string) {
  return invoke<string>("relative_path", { path });
}

export interface RecentFile {
  path: string;
  exists: boolean;
}

export function getRecentFiles() {
  return invoke<RecentFile[]>("get_recent_files");
}

export function removeRecentFile(path: string) {
  return invoke<void>("remove_recent_file", { path });
}

export function createHttpFile(path: string) {
  return invoke<void>("create_http_file", { path });
}

export function checkFileChanged() {
  return invoke<boolean>("check_file_changed");
}

export function reloadFile() {
  return invoke<void>("reload_file");
}
