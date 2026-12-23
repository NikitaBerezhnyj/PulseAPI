import { useCallback, useEffect, useState } from "react";
import { open, save } from "@tauri-apps/plugin-dialog";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  RecentFile,
  createHttpFile,
  getRecentFiles,
  loadHttpFile,
  removeRecentFile
} from "../api/file.api";
import { log } from "../api/log.api";
import appIcon from "../../assets/icon/icon.svg";
import styles from "../styles/screens/Home.module.css";
import { FilePlus, FolderOpen, Settings, X } from "lucide-react";
import { useHotKey } from "../hooks/useHotKey";

interface HomeProps {
  onFileLoaded: (path: string) => void;
  onSettingsOpen: () => void;
}

const ANATOMY: { code: string; note: string }[] = [
  { code: "@baseUrl = https://api.example.com", note: "A variable. Use it as {{baseUrl}}." },
  { code: "### Create user", note: "Starts a request. The text is its name." },
  { code: "POST {{baseUrl}}/users", note: "Method and URL." },
  { code: "Content-Type: application/json", note: "A header." },
  { code: '{ "name": "Ann" }', note: "The body, after a blank line." },
  { code: "# expect: status == 201", note: "A check. Runs after every Send." },
  { code: "# capture: id = json.id", note: "Saves a value as {{id}} for later requests." }
];

const splitPath = (path: string) => {
  const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return { name: path.slice(cut + 1), folder: path.slice(0, Math.max(cut, 0)) };
};

const HTTP_FILTERS = [{ name: "HTTP files", extensions: ["http"] }];

function Home({ onFileLoaded, onSettingsOpen }: HomeProps) {
  const [recent, setRecent] = useState<RecentFile[]>([]);
  const [dragging, setDragging] = useState(false);

  const refreshRecent = useCallback(() => {
    getRecentFiles()
      .then(setRecent)
      .catch(error => log(`Failed to load recent files: ${error}`, "error"));
  }, []);

  const openPath = useCallback(
    async (path: string) => {
      try {
        await loadHttpFile(path);
        onFileLoaded(path);
      } catch (error) {
        log(`Failed to load file: ${error}`, "error");
        refreshRecent();
      }
    },
    [onFileLoaded, refreshRecent]
  );

  useEffect(() => {
    refreshRecent();
  }, [refreshRecent]);

  useEffect(() => {
    const unlisten = getCurrentWebview().onDragDropEvent(event => {
      const { type } = event.payload;
      setDragging(type === "enter" || type === "over");
      if (type !== "drop") return;
      const file = event.payload.paths.find(p => p.toLowerCase().endsWith(".http"));
      if (file) openPath(file);
    });
    return () => {
      unlisten.then(fn => fn());
    };
  }, [openPath]);

  const handleOpenFile = async () => {
    const selected = await open({ multiple: false, filters: HTTP_FILTERS });
    if (!selected || Array.isArray(selected)) return;
    await openPath(selected);
  };

  const handleNewFile = async () => {
    try {
      const selected = await save({ filters: HTTP_FILTERS, defaultPath: "requests.http" });
      if (!selected) return;
      await createHttpFile(selected);
      onFileLoaded(selected);
    } catch (error) {
      log(`Failed to create file: ${error}`, "error");
    }
  };

  useHotKey({
    o: e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        handleOpenFile();
      }
    },
    n: e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        handleNewFile();
      }
    }
  });

  const handleRemove = async (path: string) => {
    await removeRecentFile(path);
    refreshRecent();
  };

  return (
    <div className={styles.container} data-dragging={dragging || undefined}>
      <button
        data-variant="icon"
        className={styles.settings}
        title="Settings (Ctrl+,)"
        aria-label="Settings"
        onClick={onSettingsOpen}
      >
        <Settings size={18} />
      </button>
      <div className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>
            <img className={styles.logo} src={appIcon} alt="" />
            PulseAPI
          </h1>
          <p className={styles.tagline}>
            Requests live in a plain <code>.http</code> file that you keep in Git.
          </p>
        </header>
        <div className={styles.columns}>
          <div className={styles.main}>
            <section aria-labelledby="start-heading">
              <h2 id="start-heading" className={styles.heading}>
                Start
              </h2>
              <div className={styles.actions}>
                <button data-variant="primary" className={styles.action} onClick={handleOpenFile}>
                  <FolderOpen size={16} />
                  Open file
                  <kbd>Ctrl+O</kbd>
                </button>
                <button className={styles.action} onClick={handleNewFile}>
                  <FilePlus size={16} />
                  New file
                  <kbd>Ctrl+N</kbd>
                </button>
              </div>
              <p className={styles.dropNote}>Or drop a .http file anywhere in this window.</p>
            </section>
            <section aria-labelledby="recent-heading">
              <h2 id="recent-heading" className={styles.heading}>
                Recent
              </h2>
              {recent.length > 0 ? (
                <ul className={styles.recentList}>
                  {recent.map(file => {
                    const { name, folder } = splitPath(file.path);
                    return (
                      <li key={file.path} className={styles.recentItem}>
                        <button
                          className={styles.recentPath}
                          disabled={!file.exists}
                          title={file.path}
                          onClick={() => openPath(file.path)}
                        >
                          <span className={styles.fileName}>
                            {name}
                            {!file.exists && <span className={styles.missing}>missing</span>}
                          </span>
                          <span className={styles.folder}>{folder}</span>
                        </button>
                        <button
                          data-variant="icon"
                          className={styles.removeButton}
                          title="Remove from recent"
                          aria-label={`Remove ${name} from recent`}
                          onClick={() => handleRemove(file.path)}
                        >
                          <X size={14} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className={styles.empty}>Files you open appear here.</p>
              )}
            </section>
          </div>
          <aside className={styles.aside} aria-labelledby="anatomy-heading">
            <h2 id="anatomy-heading" className={styles.heading}>
              What goes in a .http file
            </h2>
            <ul className={styles.anatomy} data-pane="response">
              {ANATOMY.map(({ code, note }) => (
                <li key={code} className={styles.anatomyRow}>
                  <code>{code}</code>
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
      {dragging && <div className={styles.dropHint}>Drop to open</div>}
    </div>
  );
}

export default Home;
