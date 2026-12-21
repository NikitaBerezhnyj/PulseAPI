#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod api;
mod cli;
mod domain;
mod parser;

use api::state::AppState;

#[cfg(all(windows, not(debug_assertions)))]
fn attach_parent_console() {
    #[link(name = "kernel32")]
    extern "system" {
        fn AttachConsole(process_id: u32) -> i32;
    }
    const ATTACH_PARENT_PROCESS: u32 = u32::MAX;
    unsafe {
        AttachConsole(ATTACH_PARENT_PROCESS);
    }
}

#[cfg(not(all(windows, not(debug_assertions))))]
fn attach_parent_console() {}

fn main() {
    if cli::try_run_cli() {
        return;
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            api::handlers::load_http_file,
            api::handlers::save_http_file,
            api::handlers::execute_request,
            api::handlers::get_runtime_variables,
            api::handlers::get_environments,
            api::handlers::get_environment_variables,
            api::handlers::clear_runtime_variables,
            api::handlers::set_environment,
            api::handlers::create_group,
            api::handlers::rename_group,
            api::handlers::delete_group,
            api::handlers::get_all_requests,
            api::handlers::create_request,
            api::handlers::update_request,
            api::handlers::rename_request,
            api::handlers::move_request,
            api::handlers::delete_request,
            api::handlers::undo_delete,
            api::handlers::add_variable,
            api::handlers::update_variable,
            api::handlers::delete_variable,
            api::handlers::get_all_variables,
            api::handlers::execute_load_test,
            api::handlers::cancel_load_test,
            api::handlers::restore_recent_file,
            api::handlers::check_file_changed,
            api::handlers::reload_file,
            api::handlers::clear_recent_file,
            api::handlers::get_recent_files,
            api::handlers::remove_recent_file,
            api::handlers::create_http_file,
            api::handlers::relative_path,
            api::handlers::request_to_curl,
            api::handlers::import_curl,
            api::log::log,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
