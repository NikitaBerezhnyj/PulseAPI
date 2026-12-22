import { useState } from "react";
import { X } from "lucide-react";
import styles from "../../styles/components/modals/ImportCurlModal.module.css";
import { useDialog } from "../../hooks/useDialog";

interface ImportCurlModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (command: string) => Promise<void>;
}

function ImportCurlModal({ isOpen, onClose, onImport }: ImportCurlModalProps) {
  const [command, setCommand] = useState("");
  const [error, setError] = useState<string | null>(null);

  const dialog = useDialog(isOpen, onClose);

  if (!isOpen) return null;

  const handleImport = async () => {
    try {
      await onImport(command.trim());
      setCommand("");
      setError(null);
      onClose();
    } catch (err) {
      setError(String(err));
    }
  };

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
        aria-labelledby="import-curl-title"
      >
        <div className={styles.header}>
          <h2 id="import-curl-title">Import curl</h2>
          <button data-variant="icon" onClick={onClose} title="Close" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <textarea
          aria-label="curl command"
          value={command}
          onChange={e => setCommand(e.target.value)}
          placeholder={
            "curl -X POST https://api.example.com/items -H 'Content-Type: application/json' -d '{}'"
          }
          autoFocus
        />
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <div className={styles.footer}>
          <button onClick={onClose}>Cancel</button>
          <button data-variant="primary" onClick={handleImport} disabled={!command.trim()}>
            Import
          </button>
        </div>
      </div>
    </div>
  );
}

export default ImportCurlModal;
