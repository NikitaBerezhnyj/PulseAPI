use crate::parser::http_file::HttpFile;
use indexmap::IndexMap;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};
use std::time::SystemTime;

#[derive(Default)]
pub struct AppState {
    pub current_file: Mutex<Option<HttpFile>>,
    pub current_path: Mutex<Option<String>>,
    pub runtime_variables: Mutex<IndexMap<String, String>>,
    pub file_mtime: Mutex<Option<SystemTime>>,
    pub environment: Mutex<Option<String>>,
    pub load_test_cancel: Mutex<Option<Arc<AtomicBool>>>,
}
