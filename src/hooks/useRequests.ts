import { useState, useCallback, useRef } from "react";
import { IHttpGroup } from "../types/groups";
import { IHttpRequest } from "../types/http";
import { log } from "../api/log.api";
import {
  getAllRequests,
  renameRequest,
  updateRequest,
  deleteRequest,
  createRequest,
  executeRequest,
  moveRequest,
  importCurl
} from "../api/requests.api";

export function useRequests() {
  const [requests, setRequests] = useState<IHttpGroup[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestsRef = useRef(requests);
  requestsRef.current = requests;

  const patchRequest = useCallback((id: string, patch: (r: IHttpRequest) => IHttpRequest) => {
    const patchMatching = (r: IHttpRequest) => (r.id === id ? patch(r) : r);
    setRequests(
      groups => groups?.map(g => ({ ...g, requests: g.requests.map(patchMatching) })) ?? null
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const requests = await getAllRequests();
      const structure: IHttpGroup[] =
        typeof requests === "string" ? JSON.parse(requests) : requests;

      setRequests(structure);
      setError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load requests";
      setError(message);
      log(message, "error");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const reload = useCallback(async () => {
    try {
      const requests = await getAllRequests();
      const structure: IHttpGroup[] =
        typeof requests === "string" ? JSON.parse(requests) : requests;

      setRequests(structure);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to reload requests";
      log(message, "error");
      throw err;
    }
  }, []);

  const create = useCallback(
    async (groupId?: string) => {
      const targetGroupId = groupId ?? null;

      try {
        const newRequestId = await createRequest(targetGroupId, "New Request", "GET", "");
        await reload();
        return newRequestId;
      } catch (err) {
        log(`Failed to create request: ${err}`, "error");
        throw err;
      }
    },
    [reload]
  );

  const importFromCurl = useCallback(
    async (command: string) => {
      try {
        const id = await importCurl(command, null, "Imported request");
        await reload();
        return id;
      } catch (err) {
        log(`Failed to import curl: ${err}`, "error");
        throw err;
      }
    },
    [reload]
  );

  const rename = useCallback(
    async (request: IHttpRequest, newName: string) => {
      try {
        await renameRequest(request.id.toString(), newName);
        patchRequest(request.id, r => ({ ...r, name: newName }));
      } catch (err) {
        log("Failed to rename request", "error");
        throw err;
      }
    },
    [patchRequest]
  );

  const update = useCallback(
    async (request: IHttpRequest) => {
      try {
        const current = requestsRef.current
          ?.flatMap(g => g.requests)
          .find(r => r.id === request.id);
        const toSave = current ? { ...request, name: current.name } : request;
        await updateRequest(request.id.toString(), toSave);
        patchRequest(request.id, () => toSave);
      } catch (err) {
        log(`Failed to update request: ${err}`, "error");
        throw err;
      }
    },
    [patchRequest]
  );

  const move = useCallback(
    async (fromGroupId: string | null, requestId: string, toGroupId: string | null) => {
      try {
        await moveRequest(fromGroupId, requestId, toGroupId);
        await reload();
      } catch (err) {
        log(`Failed to move request: ${err}`, "error");
        throw err;
      }
    },
    [reload]
  );

  const remove = useCallback(
    async (request: IHttpRequest) => {
      try {
        await deleteRequest(request.id);
        await reload();
      } catch (err) {
        log("Failed to delete request", "error");
        throw err;
      }
    },
    [reload]
  );

  const execute = useCallback(async (request: IHttpRequest) => {
    try {
      const report = await executeRequest(request.id);
      if (report.error || !report.response) throw new Error(report.error ?? "No response");
      return { ...report, response: report.response };
    } catch (err) {
      log("Failed to execute request", "error");
      throw err;
    }
  }, []);

  return {
    requests,
    loading,
    error,
    load,
    reload,
    create,
    importFromCurl,
    rename,
    update,
    move,
    remove,
    execute,
    clearError: () => setError(null)
  };
}
