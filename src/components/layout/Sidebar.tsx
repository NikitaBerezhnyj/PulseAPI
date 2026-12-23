import { useMemo, useRef, useState } from "react";
import appIcon from "../../../assets/icon/icon.svg";
import RequestList from "../sidebar/RequestList";
import styles from "../../styles/components/layout/Sidebar.module.css";
import { IHttpGroup } from "../../types/groups";
import { IHttpRequest } from "../../types/http";
import {
  Braces,
  Download,
  FilePlus,
  FolderPlus,
  Gauge,
  Keyboard,
  MoreHorizontal,
  X
} from "lucide-react";
import { ContextMenu, type MenuPoint } from "../sidebar/ContextMenu";
import { useResizable } from "../../hooks/useResizable";
import { useHotKey } from "../../hooks/useHotKey";
import type { SaveState } from "./RequestEditor";

const SAVE_LABEL: Record<SaveState, string> = {
  saved: "Saved",
  saving: "Saving…",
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
  onShortcutsOpen: () => void;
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
  onShortcutsOpen,
  onExit,
  newlyCreatedRequestId,
  onRequestEditComplete
}: SidebarProps) {
  const [search, setSearch] = useState("");
  const [moreMenu, setMoreMenu] = useState<MenuPoint | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useHotKey({
    k: e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    }
  });

  const { size, isResizing, handleMouseDown, nudge } = useResizable({
    direction: "horizontal",
    minSize: 208,
    maxSize: 480,
    defaultSize: window.innerWidth < 900 ? 232 : 270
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
      <div className={styles.brand}>
        <img className={styles.mark} src={appIcon} alt="" />
        PulseAPI
      </div>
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
          aria-label={
            saveState === "failed"
              ? "Not saved: the last edit could not be written to the file"
              : undefined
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
        <div className={styles.primaryRow}>
          <button className={styles.newRequest} onClick={() => onCreateRequest()}>
            <FilePlus size={16} />
            New request
          </button>
          <button
            data-variant="icon"
            className={styles.more}
            title="More: new group, import curl"
            aria-label="More actions"
            aria-haspopup="menu"
            aria-expanded={moreMenu !== null}
            onClick={e => {
              const rect = e.currentTarget.getBoundingClientRect();
              setMoreMenu({ x: rect.left, y: rect.bottom });
            }}
          >
            <MoreHorizontal size={16} />
          </button>
        </div>
        <input
          ref={searchRef}
          type="search"
          placeholder="Search requests (Ctrl+K)"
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
        <button
          className={styles.footerRow}
          title="Variables used as {{name}} in URLs, headers and bodies"
          onClick={onVariablesOpen}
        >
          <Braces size={16} />
          Variables
        </button>
        <button
          className={styles.footerRow}
          title="Requests, duration and concurrency for the Load test button"
          onClick={onLoadTestOpen}
        >
          <Gauge size={16} />
          Load test settings
        </button>
        <button className={styles.footerRow} onClick={onShortcutsOpen}>
          <Keyboard size={16} />
          Keyboard shortcuts
          <kbd>Ctrl+/</kbd>
        </button>
      </div>
      {moreMenu && (
        <ContextMenu
          at={moreMenu}
          onClose={() => setMoreMenu(null)}
          items={[
            { label: "New group", icon: <FolderPlus size={14} />, onSelect: onCreateGroup },
            { label: "Import curl", icon: <Download size={14} />, onSelect: onImportCurl }
          ]}
        />
      )}
      <div
        className={`${styles.resizer} ${isResizing ? styles.resizing : ""}`}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        aria-valuenow={size}
        aria-valuemin={208}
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
