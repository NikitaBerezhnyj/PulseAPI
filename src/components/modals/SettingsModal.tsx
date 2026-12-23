import { useState } from "react";
import { X } from "lucide-react";
import styles from "../../styles/components/modals/SettingsModal.module.css";
import { useDialog } from "../../hooks/useDialog";
import { getTheme, setTheme, type Theme } from "../../utils/theme";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const THEMES: { id: Theme; label: string }[] = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" }
];

const SHORTCUTS: { title: string; items: [string, string][] }[] = [
  {
    title: "Requests",
    items: [
      ["Ctrl+Enter", "Send the request"],
      ["Ctrl+N", "New request"],
      ["Ctrl+K", "Search requests"],
      ["Ctrl+`", "Show or hide the response"]
    ]
  },
  {
    title: "Anywhere",
    items: [
      ["Ctrl+, or Ctrl+/", "Open settings"],
      ["Esc", "Close a dialog or menu, cancel renaming"],
      ["Enter", "Confirm renaming"]
    ]
  },
  {
    title: "Navigation",
    items: [
      ["← →", "Switch between request tabs or response tabs, resize the sidebar when its edge is focused"],
      ["↑ ↓", "Resize the response when its top edge is focused, move through a menu"],
      ["Home End", "First or last item of a menu"]
    ]
  }
];

function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [theme, setSelected] = useState(getTheme);
  const dialog = useDialog(isOpen, onClose);
  if (!isOpen) return null;

  return (
    <div
      className={styles.overlay}
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialog.ref}
        onKeyDown={dialog.onKeyDown}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className={styles.header}>
          <h2 id="settings-title">Settings</h2>
          <button onClick={onClose} title="Close" aria-label="Close" data-variant="icon">
            <X size={16} />
          </button>
        </div>
        <section>
          <h3>Theme</h3>
          <div className={styles.themes} role="radiogroup" aria-label="Theme">
            {THEMES.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={theme === id}
                onClick={() => {
                  setTheme(id);
                  setSelected(id);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
        <h3>Keyboard shortcuts</h3>
        {SHORTCUTS.map(group => (
          <section key={group.title}>
            <h4>{group.title}</h4>
            <dl className={styles.list}>
              {group.items.map(([keys, action]) => (
                <div key={keys} className={styles.row}>
                  <dt>
                    <kbd>{keys}</kbd>
                  </dt>
                  <dd>{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <p className={styles.note}>On macOS use Cmd instead of Ctrl.</p>
      </div>
    </div>
  );
}

export default SettingsModal;
