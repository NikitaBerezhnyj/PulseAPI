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
import styles from "../styles/screens/Home.module.css";
import { HeartPulse, X } from "lucide-react";

interface HomeProps {
  onFileLoaded: (path: string) => void;
}

const SAMPLE = `GET https://api.example.com/users
Authorization: Bearer {{token}}

# expect: status == 200`;

const splitPath = (path: string) => {
  const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
  return { name: path.slice(cut + 1), folder: path.slice(0, Math.max(cut, 0)) };
};

const HTTP_FILTERS = [{ name: "HTTP files", extensions: ["http"] }];

function Home({ onFileLoaded }: HomeProps) {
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

  const handleRemove = async (path: string) => {
    await removeRecentFile(path);
    refreshRecent();
  };

  return (
    <div className={styles.container} data-dragging={dragging || undefined}>
      <div className={styles.content}>
        <header className={styles.header}>
          <h1 className={styles.title}>
            <HeartPulse size={28} className={styles.logo} />
            PulseAPI
          </h1>
          <div className={styles.actions}>
            <button data-variant="primary" onClick={handleOpenFile}>
              Open file
            </button>
            <button onClick={handleNewFile}>New file</button>
          </div>
        </header>
        {recent.length > 0 ? (
          <section aria-labelledby="recent-heading">
            <h2 id="recent-heading" className={styles.heading}>
              Recent
            </h2>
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
          </section>
        ) : (
          <section>
            <p className={styles.lead}>
              Requests live in a plain <code>.http</code> file that you keep in Git. Open one, or
              start a new file:
            </p>
            <pre className={styles.sample}>{SAMPLE}</pre>
          </section>
        )}
      </div>
      {dragging && <div className={styles.dropHint}>Drop to open</div>}
    </div>
  );
}

export default Home;
