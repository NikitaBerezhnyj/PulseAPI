import { useEffect, useRef, useState } from "react";
import { log } from "../api/log.api";
import ImportCurlModal from "../components/modals/ImportCurlModal";
import { requestToCurl, undoDelete } from "../api/requests.api";
import Sidebar from "../components/layout/Sidebar";
import VariablesModal from "../components/modals/VariablesModal";
import { IHttpRequest } from "../types/http";
import { useVariables } from "../hooks/useVariables";
import { useRequests } from "../hooks/useRequests";
import { IHttpGroup } from "../types/groups";
import { useGroups } from "../hooks/useGroups";
import styles from "../styles/screens/Workspace.module.css";
import RequestEditor, { type EditState, type SaveState } from "../components/layout/RequestEditor";
import { ResponseViewer } from "../components/layout/ResponseViewer";
import { useLoadTest } from "../hooks/useLoadTest";
import { ResponseData } from "../types/response";
import { LoadTestModal } from "../components/modals/LoadTestModal";
import ShortcutsModal from "../components/modals/ShortcutsModal";
import { useHotKey } from "../hooks/useHotKey";
import { checkFileChanged, clearRecentFile, reloadFile } from "../api/file.api";
import { cancelLoadTest } from "../api/load-test.api";

interface WorkspaceProps {
  filePath: string;
  onExit: () => void;
}

function Workspace({ filePath, onExit }: WorkspaceProps) {
  const [activeRequestId, setActiveRequestId] = useState<string | null>(null);
  const [responses, setResponses] = useState<Map<string, ResponseData>>(new Map());
  const [sendingIds, setSendingIds] = useState<Set<string>>(new Set());
  const [newlyCreatedRequestId, setNewlyCreatedRequestId] = useState<string | null>(null);
  const [newlyCreatedGroupId, setNewlyCreatedGroupId] = useState<string | null>(null);
  const [isVariablesModalOpen, setIsVariablesModalOpen] = useState(false);
  const [isLoadTestModalOpen, setIsLoadTestModalOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isResponseVisible, setIsResponseVisible] = useState(false);
  const [loadTestConfig, setLoadTestConfig] = useState({
    totalRequests: 100,
    durationSecs: 10,
    concurrent: 10
  });

  const responseRef = useRef<HTMLDivElement>(null);
  const sendTokensRef = useRef(new Map<string, object>());
  const [isImportCurlOpen, setIsImportCurlOpen] = useState(false);
  const loadTestIdRef = useRef<string | null>(null);
  const editStateRef = useRef<EditState>({ dirty: false, discard: () => {} });
  const [fileChanged, setFileChanged] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [undoLabel, setUndoLabel] = useState<string | null>(null);

  const {
    variables,
    envVariables,
    runtimeVariables,
    environments,
    environment,
    loadScopes,
    selectEnvironment,
    clearRuntime,
    load: loadVariables,
    add: addVariable,
    update: updateVariable,
    remove: deleteVariable,
    error: variablesError,
    clearError: clearVariablesError
  } = useVariables();

  const {
    requests,
    loading,
    error: requestsError,
    load: loadRequests,
    reload: reloadRequests,
    create: createRequest,
    importFromCurl,
    rename: renameRequest,
    update: updateRequest,
    move: moveRequest,
    remove: deleteRequest,
    execute: executeRequest
  } = useRequests();

  const {
    create: createGroup,
    rename: renameGroup,
    remove: deleteGroup
  } = useGroups({ reload: loadRequests });

  const {
    progress: loadTestProgress,
    running: loadTestRunning,
    error: loadTestError,
    result: loadTestResult,
    execute: executeLoadTest,
    clearError: clearLoadTestError
  } = useLoadTest();

  useHotKey({
    "/": e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setIsShortcutsOpen(true);
      }
    },
    n: e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        handleCreateRequest();
      }
    },
    "`": e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setIsResponseVisible(prev => !prev);
      }
    }
  });

  useEffect(() => {
    loadRequests();
    loadVariables();
    loadScopes();
  }, []);

  const reloadFromDisk = async () => {
    editStateRef.current.discard();
    setSaveState("saved");
    setUndoLabel(null);
    setFileChanged(false);
    try {
      await reloadFile();
      await Promise.all([loadRequests(), loadVariables(), loadScopes()]);
    } catch (err) {
      log(`Failed to reload file: ${err}`, "error");
    }
  };
  const reloadFromDiskRef = useRef(reloadFromDisk);
  reloadFromDiskRef.current = reloadFromDisk;

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        if (!(await checkFileChanged())) return;
        if (editStateRef.current.dirty) setFileChanged(true);
        else await reloadFromDiskRef.current();
      } catch (err) {
        log(`Failed to check file: ${err}`, "error");
      }
    }, 2000);
    return () => clearInterval(timer);
  }, []);

  const allVariableNames = [
    ...new Set([
      ...Object.keys(variables ?? {}),
      ...Object.keys(envVariables),
      ...Object.keys(runtimeVariables)
    ])
  ];

  const storeResponse = (id: string, value: ResponseData) =>
    setResponses(prev => new Map(prev).set(id, value));

  const setSending = (id: string, sending: boolean) =>
    setSendingIds(prev => {
      const next = new Set(prev);
      if (sending) next.add(id);
      else next.delete(id);
      return next;
    });

  useEffect(() => {
    const id = loadTestIdRef.current;
    if (!id) return;
    if (loadTestRunning && loadTestProgress > 0) {
      storeResponse(id, {
        type: "load-test",
        data: {
          totalRequests: 0,
          successful: 0,
          failed: 0,
          totalDurationMs: 0,
          avgResponseTimeMs: 0,
          minResponseTimeMs: 0,
          maxResponseTimeMs: 0,
          p50ResponseTimeMs: 0,
          p95ResponseTimeMs: 0,
          p99ResponseTimeMs: 0,
          cancelled: false,
          requestsPerSecond: 0,
          errors: [],
          statusCodes: {}
        },
        progress: loadTestProgress,
        running: true
      });
    } else if (!loadTestRunning && loadTestResult) {
      storeResponse(id, {
        type: "load-test",
        data: loadTestResult,
        progress: 1,
        running: false
      });
    }
  }, [loadTestRunning, loadTestResult, loadTestProgress]);

  const activeRequest =
    requests?.flatMap(g => g.requests).find(r => r.id === activeRequestId) ?? null;

  const handleCreateGroup = async () => {
    try {
      const newGroupId = await createGroup("New Group");
      setNewlyCreatedGroupId(newGroupId);
    } catch (err) {
      log(`Failed to create group in workspace: ${err}`, "error");
    }
  };

  const handleCreateRequest = async (group?: IHttpGroup) => {
    try {
      const newRequestId = await createRequest(group?.id);
      setNewlyCreatedRequestId(newRequestId);
    } catch (err) {
      log(`Failed to create request in workspace: ${err}`, "error");
    }
  };

  const handleImportCurl = async (command: string) => {
    const id = await importFromCurl(command);
    setActiveRequestId(id);
  };

  const handleCopyCurl = async (request: IHttpRequest) => {
    try {
      await updateRequest(request);
      await navigator.clipboard.writeText(await requestToCurl(request.id));
    } catch (err) {
      log(`Failed to copy curl: ${err}`, "error");
      throw err;
    }
  };

  useEffect(() => {
    if (!undoLabel) return;
    const timer = setTimeout(() => setUndoLabel(null), 8000);
    return () => clearTimeout(timer);
  }, [undoLabel]);

  const handleDeleteRequest = async (request: IHttpRequest) => {
    try {
      await deleteRequest(request);
      setUndoLabel(`Deleted request "${request.name}"`);
    } catch (err) {
      log(`Failed to delete request in workspace: ${err}`, "error");
    }
  };

  const handleDeleteGroup = async (group: IHttpGroup) => {
    try {
      await deleteGroup(group);
      setUndoLabel(`Deleted group "${group.name}"`);
    } catch (err) {
      log(`Failed to delete group in workspace: ${err}`, "error");
    }
  };

  const handleUndoDelete = async () => {
    setUndoLabel(null);
    try {
      await undoDelete();
      await reloadRequests();
    } catch (err) {
      log(`Failed to undo delete: ${err}`, "error");
    }
  };

  const handleMoveRequest = async (
    requestId: string,
    fromGroupId: string | null,
    toGroupId: string | null
  ) => {
    try {
      await moveRequest(fromGroupId, requestId, toGroupId);
    } catch (err) {
      log(`Failed to move request: ${err}`, "error");
    }
  };

  const handleExecuteRequest = async (request: IHttpRequest) => {
    const id = request.id;
    const token = {};
    sendTokensRef.current.set(id, token);
    setSending(id, true);
    setIsResponseVisible(true);
    try {
      const report = await executeRequest(request);
      loadScopes();
      if (sendTokensRef.current.get(id) !== token) return;
      storeResponse(id, { type: "http", data: report.response, report });
    } catch (err) {
      if (sendTokensRef.current.get(id) !== token) return;
      log(`Failed request execution workspace: ${err}`, "error");
      const message = err instanceof Error ? err.message : String(err);
      storeResponse(id, { type: "error", message });
    } finally {
      if (sendTokensRef.current.get(id) === token) {
        sendTokensRef.current.delete(id);
        setSending(id, false);
      }
    }
  };

  const handleCancelRequest = (request: IHttpRequest) => {
    sendTokensRef.current.delete(request.id);
    setSending(request.id, false);
  };

  const handleExecuteLoadTest = async (request: IHttpRequest) => {
    loadTestIdRef.current = request.id;
    setIsResponseVisible(true);
    try {
      await executeLoadTest(
        request.id,
        loadTestConfig.totalRequests,
        loadTestConfig.durationSecs,
        loadTestConfig.concurrent
      );
    } catch (err) {
      log(`Load test failed: ${err}`, "error");
    }
  };

  const handleOnVariables = () => {
    setIsVariablesModalOpen(true);
    loadScopes();
    clearVariablesError();
  };

  const handleOnLoadTest = () => {
    setIsLoadTestModalOpen(true);
  };

  const handleExit = async () => {
    await clearRecentFile();
    onExit();
  };

  if (loading) {
    return (
      <div className={styles.status}>
        <p>Loading file…</p>
      </div>
    );
  }

  if (requestsError) {
    return (
      <div className={`${styles.status} ${styles.statusError}`}>
        <h2>Error</h2>
        <p>{requestsError}</p>
        <button onClick={onExit}>Back to start</button>
      </div>
    );
  }

  if (!requests) {
    return (
      <div className={styles.status}>
        <h2>No requests loaded</h2>
        <p>Open the file again from the start screen.</p>
        <button onClick={onExit}>Back to start</button>
      </div>
    );
  }

  return (
    <>
      <section className={styles.container}>
        <Sidebar
          fileName={filePath.split(/[\\/]/).pop() ?? filePath}
          activeRequestId={activeRequestId}
          requestsGroups={requests}
          onCreateGroup={handleCreateGroup}
          onImportCurl={() => setIsImportCurlOpen(true)}
          onGroupRename={renameGroup}
          onGroupDelete={handleDeleteGroup}
          newlyCreatedGroupId={newlyCreatedGroupId}
          onGroupEditComplete={() => setNewlyCreatedGroupId(null)}
          onCreateRequest={handleCreateRequest}
          onRequestClick={(request: IHttpRequest) => setActiveRequestId(request.id)}
          onRequestRename={renameRequest}
          onRequestDelete={handleDeleteRequest}
          onMoveRequest={handleMoveRequest}
          saveState={saveState}
          onVariablesOpen={handleOnVariables}
          onLoadTestOpen={handleOnLoadTest}
          onShortcutsOpen={() => setIsShortcutsOpen(true)}
          onExit={handleExit}
          newlyCreatedRequestId={newlyCreatedRequestId}
          onRequestEditComplete={() => setNewlyCreatedRequestId(null)}
        />
        <div className={styles.editorContainer}>
          <RequestEditor
            request={activeRequest}
            variables={allVariableNames}
            onChange={updateRequest}
            onSaveStateChange={setSaveState}
            environments={environments}
            environment={environment}
            onEnvironmentChange={selectEnvironment}
            onSend={handleExecuteRequest}
            onTest={handleExecuteLoadTest}
            sending={activeRequestId !== null && sendingIds.has(activeRequestId)}
            onCancel={handleCancelRequest}
            onCopyCurl={handleCopyCurl}
            loadTestRunning={loadTestRunning}
            loadTestProgress={loadTestProgress}
            loadTestHint={`Load test: ${loadTestConfig.totalRequests} requests, ${loadTestConfig.concurrent} concurrent, ${loadTestConfig.durationSecs}s (change in Load test settings)`}
            onCancelTest={() =>
              cancelLoadTest().catch(err => log(`Cancel failed: ${err}`, "error"))
            }
            editStateRef={editStateRef}
            responseVisible={isResponseVisible}
            onToggleResponse={() => setIsResponseVisible(prev => !prev)}
          />
          <div
            ref={responseRef}
            className={styles.response}
            data-pane="response"
            style={{ display: isResponseVisible ? "block" : "none" }}
          >
            <ResponseViewer
              sending={activeRequestId !== null && sendingIds.has(activeRequestId)}
              response={(activeRequestId && responses.get(activeRequestId)) || null}
            />
          </div>
        </div>
      </section>
      <ImportCurlModal
        isOpen={isImportCurlOpen}
        onClose={() => setIsImportCurlOpen(false)}
        onImport={handleImportCurl}
      />
      <VariablesModal
        isOpen={isVariablesModalOpen}
        onClose={() => setIsVariablesModalOpen(false)}
        variables={variables}
        envVariables={envVariables}
        runtimeVariables={runtimeVariables}
        onClearRuntime={clearRuntime}
        onAdd={addVariable}
        onUpdate={updateVariable}
        onDelete={deleteVariable}
        error={variablesError}
        onClearError={clearVariablesError}
      />
      <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
      <LoadTestModal
        isOpen={isLoadTestModalOpen}
        onClose={() => setIsLoadTestModalOpen(false)}
        initialValues={loadTestConfig}
        onSave={async values => {
          setLoadTestConfig(values);
          setIsLoadTestModalOpen(false);
        }}
      />
      {undoLabel && (
        <div className={`${styles.notice} ${styles.undo}`} role="status">
          <p>{undoLabel}</p>
          <button onClick={handleUndoDelete}>Undo</button>
        </div>
      )}
      {fileChanged && (
        <div className={styles.notice} role="status">
          <p>File changed on disk</p>
          <button onClick={reloadFromDisk}>Reload</button>
        </div>
      )}
      {loadTestError && (
        <div className={styles.error} role="alert">
          <p>Load Test Error: {loadTestError}</p>
          <button onClick={clearLoadTestError}>Dismiss</button>
        </div>
      )}
    </>
  );
}

export default Workspace;
