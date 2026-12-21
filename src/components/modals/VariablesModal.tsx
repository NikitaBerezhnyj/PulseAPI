import { useState, useEffect } from "react";
import { X, Plus, Pencil, Trash2, Check } from "lucide-react";
import styles from "../../styles/components/modals/VariablesModal.module.css";
import { useDialog } from "../../hooks/useDialog";

interface VariablesModalProps {
  isOpen: boolean;
  onClose: () => void;
  variables: Record<string, string>;
  envVariables: Record<string, string>;
  runtimeVariables: Record<string, string>;
  onClearRuntime: () => void;
  onAdd: (key: string, value: string) => Promise<void>;
  onUpdate: (key: string, value: string) => Promise<void>;
  onDelete: (key: string) => Promise<void>;
  error: string | null;
  onClearError: () => void;
}

interface VariableItem {
  key: string;
  value: string;
  isEditing: boolean;
}

function ReadOnlyList({ items, empty }: { items: Record<string, string>; empty: string }) {
  const entries = Object.entries(items);
  if (entries.length === 0) return <p className={styles.readOnlyEmpty}>{empty}</p>;
  return (
    <>
      {entries.map(([key, value]) => (
        <div key={key} className={styles.variableItem}>
          <div className={styles.variableKey}>
            <span>{key}</span>
          </div>
          <div className={styles.variableValue}>
            <span>{value || <em className={styles.empty}>empty</em>}</span>
          </div>
        </div>
      ))}
    </>
  );
}

function VariablesModal({
  isOpen,
  onClose,
  variables,
  envVariables,
  runtimeVariables,
  onClearRuntime,
  onAdd,
  onUpdate,
  onDelete,
  error,
  onClearError
}: VariablesModalProps) {
  const [variablesList, setVariablesList] = useState<VariableItem[]>([]);
  const [isAdding, setIsAdding] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [editValue, setEditValue] = useState("");

  const dialog = useDialog(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      const items = Object.entries(variables).map(([key, value]) => ({
        key,
        value,
        isEditing: false
      }));
      setVariablesList(items);
      setIsAdding(false);
    }
  }, [isOpen, variables]);

  if (!isOpen) return null;

  const handleAdd = async () => {
    const key = newKey.trim();
    const value = newValue.trim();

    if (!key) {
      return;
    }

    if (variablesList.some(v => v.key === key)) {
      return;
    }

    await onAdd(key, value);
    setNewKey("");
    setNewValue("");
    setIsAdding(false);
  };

  const handleStartEdit = (item: VariableItem) => {
    setVariablesList(prev =>
      prev.map(v => ({
        ...v,
        isEditing: v.key === item.key
      }))
    );
    setEditValue(item.value);
    onClearError();
  };

  const handleSaveEdit = async (originalKey: string) => {
    const value = editValue.trim();

    await onUpdate(originalKey, value);
    setVariablesList(prev =>
      prev.map(v => (v.key === originalKey ? { ...v, value, isEditing: false } : v))
    );
    setEditValue("");
  };

  const handleCancelEdit = () => {
    setVariablesList(prev => prev.map(v => ({ ...v, isEditing: false })));
    setEditValue("");
    onClearError();
  };

  const handleDelete = async (key: string) => {
    if (!confirm(`Are you sure you want to delete variable "${key}"?`)) {
      return;
    }

    await onDelete(key);
    setVariablesList(prev => prev.filter(v => v.key !== key));
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className={styles.overlay} onClick={handleOverlayClick}>
      <div
        ref={dialog.ref}
        onKeyDown={dialog.onKeyDown}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="variables-title"
      >
        <div className={styles.header}>
          <h2 id="variables-title">Variables</h2>
          <button
            className={styles.closeButton}
            onClick={onClose}
            title="Close"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className={styles.error} role="alert">
            <span>{error}</span>
            <button onClick={onClearError} title="Dismiss" aria-label="Dismiss">
              <X size={14} />
            </button>
          </div>
        )}

        <div className={styles.content}>
          <div className={styles.variablesList}>
            <h3 className={styles.sectionTitle}>File variables</h3>
            {variablesList.length === 0 && !isAdding && (
              <div className={styles.emptyState}>
                <p>No variables yet</p>
                <span>Add your first file variable</span>
              </div>
            )}

            {variablesList.map(item => (
              <div key={item.key} className={styles.variableItem}>
                {item.isEditing ? (
                  <>
                    <div className={styles.variableKey}>
                      <span>{item.key}</span>
                    </div>
                    <input
                      type="text"
                      className={styles.variableInput}
                      value={editValue}
                      onChange={e => setEditValue(e.target.value)}
                      placeholder="Value"
                      autoFocus
                    />
                    <div className={styles.actions}>
                      <button
                        className={styles.saveButton}
                        onClick={() => handleSaveEdit(item.key)}
                        title="Save"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        className={styles.cancelButton}
                        onClick={handleCancelEdit}
                        title="Cancel"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className={styles.variableKey}>
                      <span>{item.key}</span>
                    </div>
                    <div className={styles.variableValue}>
                      <span>{item.value || <em className={styles.empty}>empty</em>}</span>
                    </div>
                    <div className={styles.actions}>
                      <button
                        className={styles.editButton}
                        onClick={() => handleStartEdit(item)}
                        title="Edit"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className={styles.deleteButton}
                        onClick={() => handleDelete(item.key)}
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}

            {isAdding && (
              <div className={`${styles.variableItem} ${styles.adding}`}>
                <input
                  type="text"
                  className={styles.variableInput}
                  value={newKey}
                  onChange={e => setNewKey(e.target.value)}
                  placeholder="Variable name"
                  autoFocus
                />
                <input
                  type="text"
                  className={styles.variableInput}
                  value={newValue}
                  onChange={e => setNewValue(e.target.value)}
                  placeholder="Value"
                />
                <div className={styles.actions}>
                  <button className={styles.saveButton} onClick={handleAdd} title="Add">
                    <Check size={16} />
                  </button>
                  <button
                    className={styles.cancelButton}
                    onClick={() => {
                      setIsAdding(false);
                      setNewKey("");
                      setNewValue("");
                      onClearError();
                    }}
                    title="Cancel"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            )}

            <h3 className={styles.sectionTitle}>Environment variables (read-only)</h3>
            <ReadOnlyList items={envVariables} empty="No environment variables" />

            <h3 className={styles.sectionTitle}>
              <span>Run-time variables (read-only)</span>
              <button
                className={styles.deleteButton}
                onClick={onClearRuntime}
                disabled={Object.keys(runtimeVariables).length === 0}
                title="Clear run-time variables"
              >
                <Trash2 size={14} />
              </button>
            </h3>
            <ReadOnlyList items={runtimeVariables} empty="No run-time variables" />
          </div>
        </div>

        <div className={styles.footer}>
          <button
            className={styles.addButton}
            onClick={() => setIsAdding(true)}
            disabled={isAdding}
          >
            <Plus size={16} />
            <span>Add Variable</span>
          </button>
          <button className={styles.closeFooterButton} onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default VariablesModal;
