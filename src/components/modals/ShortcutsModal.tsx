import { X } from "lucide-react";
import styles from "../../styles/components/modals/ShortcutsModal.module.css";
import { useDialog } from "../../hooks/useDialog";

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS: { title: string; items: [string, string][] }[] = [
  {
    title: "Requests",
    items: [
      ["Ctrl+Enter", "Send the request"],
      ["Ctrl+`", "Show or hide the response"]
    ]
  },
  {
    title: "Anywhere",
    items: [
      ["Ctrl+/", "Open this list"],
      ["Esc", "Close a dialog or menu, cancel renaming"],
      ["Enter", "Confirm renaming"]
    ]
  },
  {
    title: "Navigation",
    items: [
      ["← →", "Switch tabs, resize the sidebar when its edge is focused"],
      ["↑ ↓ Home End", "Move through a menu"]
    ]
  }
];

function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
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
        aria-labelledby="shortcuts-title"
      >
        <div className={styles.header}>
          <h2 id="shortcuts-title">Keyboard shortcuts</h2>
          <button onClick={onClose} title="Close" aria-label="Close" data-variant="icon">
            <X size={16} />
          </button>
        </div>
        {SHORTCUTS.map(group => (
          <section key={group.title}>
            <h3>{group.title}</h3>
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
      </div>
    </div>
  );
}

export default ShortcutsModal;
