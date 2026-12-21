import { useState } from "react";
import { X } from "lucide-react";
import styles from "../../styles/components/modals/ImportCurlModal.module.css";
import { useHotKey } from "../../hooks/useHotKey";

interface ImportCurlModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (command: string) => Promise<void>;
}

function ImportCurlModal({ isOpen, onClose, onImport }: ImportCurlModalProps) {
  const [command, setCommand] = useState("");
  const [error, setError] = useState<string | null>(null);

  useHotKey(
    {
      Escape: e => {
        e.preventDefault();
        onClose();
      }
    },
    undefined,
    isOpen
  );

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
      <div className={styles.modal}>
        <div className={styles.header}>
          <h2>Import curl</h2>
          <button onClick={onClose} title="Close">
            <X size={20} />
          </button>
        </div>
        <textarea
          value={command}
          onChange={e => setCommand(e.target.value)}
          placeholder={"curl -X POST https://api.example.com/items -H 'Content-Type: application/json' -d '{}'"}
          autoFocus
        />
        {error && <div className={styles.error}>{error}</div>}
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
