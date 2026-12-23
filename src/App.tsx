import { useEffect, useState } from "react";
import Home from "./screens/Home";
import Workspace from "./screens/Workspace";
import { IScreen } from "./types/screens";
import "./App.css";
import SettingsModal from "./components/modals/SettingsModal";
import { useHotKey } from "./hooks/useHotKey";
import { tryRestoreRecentFile } from "./api/file.api";

function App() {
  const [currentScreen, setCurrentScreen] = useState<IScreen | null>(null);

  const [filePath, setFilePath] = useState("");

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const openSettings = (e?: KeyboardEvent) => {
    if (e && !e.ctrlKey && !e.metaKey) return;
    e?.preventDefault();
    setIsSettingsOpen(true);
  };

  useHotKey({ ",": openSettings, "/": openSettings });

  useEffect(() => {
    tryRestoreRecentFile()
      .then(path => {
        setFilePath(path ?? "");
        setCurrentScreen(path ? "workspace" : "home");
      })
      .catch(() => {
        setCurrentScreen("home");
      });
  }, []);

  const handleFileLoaded = (path: string) => {
    setFilePath(path);
    setCurrentScreen("workspace");
  };

  const handleExitWorkspace = () => {
    setCurrentScreen("home");
  };

  if (currentScreen === null) {
    return null;
  }

  return (
    <main>
      {currentScreen === "home" && (
        <Home onFileLoaded={handleFileLoaded} onSettingsOpen={() => openSettings()} />
      )}
      {currentScreen === "workspace" && (
        <Workspace
          filePath={filePath}
          onExit={handleExitWorkspace}
          onSettingsOpen={() => openSettings()}
        />
      )}
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </main>
  );
}

export default App;
