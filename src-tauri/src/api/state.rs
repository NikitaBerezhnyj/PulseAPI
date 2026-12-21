use crate::parser::http_file::HttpFile;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

#[derive(Default)]
pub struct AppState {
    pub current_file: Mutex<Option<HttpFile>>,
    pub current_path: Mutex<Option<String>>,
    pub load_test_cancel: Mutex<Option<Arc<AtomicBool>>>,
}
