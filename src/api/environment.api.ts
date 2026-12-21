import { invoke } from "@tauri-apps/api/tauri";

export function getEnvironments() {
  return invoke<string[]>("get_environments");
}

export function setEnvironment(name: string | null) {
  return invoke<void>("set_environment", { name });
}

export function getEnvironmentVariables() {
  return invoke<Record<string, string>>("get_environment_variables");
}

export function getRuntimeVariables() {
  return invoke<Record<string, string>>("get_runtime_variables");
}

export function clearRuntimeVariables() {
  return invoke<void>("clear_runtime_variables");
}
