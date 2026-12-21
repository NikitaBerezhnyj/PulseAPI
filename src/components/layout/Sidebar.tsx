import { useMemo, useState } from "react";
import RequestList from "../sidebar/RequestList";
import styles from "../../styles/components/layout/Sidebar.module.css";
import { IHttpGroup } from "../../types/groups";
import { IHttpRequest } from "../../types/http";
import { Download, FilePlus, FolderPlus, X } from "lucide-react";
import { useResizable } from "../../hooks/useResizable";
import type { SaveState } from "./RequestEditor";

const SAVE_LABEL: Record<SaveState, string> = {
  saved: "Saved",
  saving: "Saving�",
  failed: "Not saved"
};

interface SidebarProps {
  fileName: string;
  activeRequestId: string | null;
  requestsGroups: IHttpGroup[];
  onCreateGroup: () => void;
  onImportCurl: () => void;
  onGroupRename: (group: IHttpGroup, newName: string) => void;
  onGroupDelete: (group: IHttpGroup) => void;
  newlyCreatedGroupId: string | null;
  onGroupEditComplete: () => void;
  onRequestClick?: (request: IHttpRequest) => void;
  onCreateRequest: (group?: IHttpGroup) => void;
  onRequestRename: (request: IHttpRequest, newName: string) => void;
  onRequestDelete(request: IHttpRequest): void;
  onMoveRequest: (requestId: string, fromGroupId: string | null, toGroupId: string | null) => void;
  newlyCreatedRequestId: string | null;
  onRequestEditComplete: () => void;
  saveState: SaveState;
  onVariablesOpen: () => void;
  onLoadTestOpen: () => void;
  onExit: () => void;
}

function Sidebar({
  fileName,
  activeRequestId,
  requestsGroups,
  onRequestClick,
  onCreateRequest,
  onCreateGroup,
  onImportCurl,
  onGroupRename,
  onGroupDelete,
  newlyCreatedGroupId,
  onGroupEditComplete,
  onRequestRename,
  onRequestDelete,
  onMoveRequest,
  saveState,
  onVariablesOpen,
  onLoadTestOpen,
  onExit,
  newlyCreatedRequestId,
  onRequestEditComplete
}: SidebarProps) {
  const [search, setSearch] = useState("");

  const { size, isResizing, handleMouseDown, nudge } = useResizable({
    direction: "horizontal",
    minSize: 220,
    maxSize: 480,
    defaultSize: 280
  });

  const query = search.trim().toLowerCase();
  const filteredGroups = useMemo(() => {
    if (!query) return requestsGroups;
    return requestsGroups
      .map(group => ({
        ...group,
        requests: group.requests.filter(req => req.name.toLowerCase().includes(query))
      }))
      .filter(group => group.requests.length > 0);
  }, [query, requestsGroups]);

  const isEmptyFile = requestsGroups.every(g => g.name === null && g.requests.length === 0);
  let emptyMessage: string | null = null;
  if (isEmptyFile) emptyMessage = "No requests yet. Add the first one with New request.";
  else if (query && filteredGroups.length === 0)
    emptyMessage = `No request name matches "${search.trim()}".`;

  return (
    <aside className={styles.sidebar} style={{ width: `${size}px` }}>
      <div className={styles.header}>
        <h1 className={styles.fileName} title={fileName}>
          {fileName}
        </h1>
        <span
          className={`${styles.saveState} ${saveState === "failed" ? styles.saveFailed : ""}`}
          role="status"
          title={
            saveState === "failed" ? "The last edit could not be written to the file" : undefined
          }
        >
          {SAVE_LABEL[saveState]}
        </span>
        <button
          data-variant="icon"
          className={styles.close}
          title="Close file"
          aria-label="Close file"
          onClick={onExit}
        >
          <X size={14} />
        </button>
      </div>
      <div className={styles.actionBar}>
        <div className={styles.actions}>
          <button onClick={() => onCreateRequest()}>
            <FilePlus size={14} />
            New request
          </button>
          <button onClick={onCreateGroup}>
            <FolderPlus size={14} />
            New group
          </button>
          <button title="Import request from a curl command" onClick={onImportCurl}>
            <Download size={14} />
            Import curl
          </button>
        </div>
        <input
          type="search"
          placeholder="Search requests"
          value={search}
          onChange={e => setSearch(e.target.value)}
          aria-label="Search requests"
        />
      </div>
      {emptyMessage && <p className={styles.empty}>{emptyMessage}</p>}
      <RequestList
        groups={filteredGroups}
        activeRequestId={activeRequestId}
        onGroupRename={onGroupRename}
        onGroupDelete={onGroupDelete}
        newlyCreatedGroupId={newlyCreatedGroupId}
        onGroupEditComplete={onGroupEditComplete}
        onCreateRequest={onCreateRequest}
        onRequestClick={onRequestClick}
        onRequestRename={onRequestRename}
        onRequestDelete={onRequestDelete}
        onMoveRequest={onMoveRequest}
        newlyCreatedRequestId={newlyCreatedRequestId}
        onRequestEditComplete={onRequestEditComplete}
      />
      <div className={styles.footer}>
        <div className={styles.actions}>
          <button onClick={onVariablesOpen}>Variables</button>
          <button onClick={onLoadTestOpen}>Load test settings</button>
        </div>
      </div>
      <div
        className={`${styles.resizer} ${isResizing ? styles.resizing : ""}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuenow={size}
        aria-valuemin={220}
        aria-valuemax={480}
        tabIndex={0}
        onMouseDown={handleMouseDown}
        onKeyDown={e => {
          const delta = { ArrowLeft: -16, ArrowRight: 16 }[e.key];
          if (!delta) return;
          e.preventDefault();
          nudge(delta);
        }}
      />
    </aside>
  );
}

export default Sidebar;
