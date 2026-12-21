import { invoke } from "@tauri-apps/api/core";
import type { IHttpRequest } from "../types/http";
import type { IRunReport } from "../types/run";

export function getAllRequests() {
  return invoke<IHttpRequest[]>("get_all_requests");
}

export function executeRequest(requestId: string) {
  return invoke<IRunReport>("execute_request", { requestId });
}

export function createRequest(groupId: string | null, name: string, method: string, url: string) {
  return invoke<string>("create_request", { groupId, name, method, url });
}

export function renameRequest(requestId: string, newName: string) {
  return invoke<void>("rename_request", { requestId, newName });
}

export function updateRequest(requestId: string, request: IHttpRequest) {
  return invoke<void>("update_request", {
    requestId,
    request: request.request,
    checks: request.checks.map(c => c.raw),
    captures: request.captures.map(c => c.raw)
  });
}

export function moveRequest(
  fromGroupId: string | null,
  requestId: string,
  toGroupId: string | null
) {
  return invoke<void>("move_request", { fromGroupId, requestId, toGroupId });
}

export function deleteRequest(requestId: string) {
  return invoke<void>("delete_request", { requestId });
}

export function undoDelete() {
  return invoke<void>("undo_delete");
}

export function getRuntimeVariables() {
  return invoke<Record<string, string>>("get_runtime_variables");
}

export function getEnvironments() {
  return invoke<string[]>("get_environments");
}

export function setEnvironment(name: string | null) {
  return invoke<void>("set_environment", { name });
}

export function requestToCurl(requestId: string) {
  return invoke<string>("request_to_curl", { requestId });
}

export function importCurl(command: string, groupId: string | null, name: string) {
  return invoke<string>("import_curl", { command, groupId, name });
}
