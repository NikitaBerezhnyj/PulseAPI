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

const HTTP_FILTERS = [{ name: "HTTP files", extensions: ["http"] }];

function Home({ onFileLoaded }: HomeProps) {
  const [recent, setRecent] = useState<RecentFile[]>([]);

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
      if (event.payload.type !== "drop") return;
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
    <div className={styles.container}>
      <div className={styles.content}>
        <div className={styles.title}>
          <HeartPulse size={32} />
          <h1>PulseAPI</h1>
        </div>
        <div className={styles.actions}>
          <button className={styles.openButton} onClick={handleOpenFile}>
            Open .http file
          </button>
          <button className={styles.openButton} onClick={handleNewFile}>
            New file
          </button>
        </div>
        <p className={styles.hint}>or drop a .http file here</p>
        {recent.length > 0 && (
          <ul className={styles.recentList}>
            {recent.map(file => (
              <li key={file.path} className={styles.recentItem}>
                <button
                  className={styles.recentPath}
                  disabled={!file.exists}
                  title={file.path}
                  onClick={() => openPath(file.path)}
                >
                  {file.path}
                  {!file.exists && " (missing)"}
                </button>
                <button
                  className={styles.removeButton}
                  title="Remove from recent"
                  onClick={() => handleRemove(file.path)}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default Home;
