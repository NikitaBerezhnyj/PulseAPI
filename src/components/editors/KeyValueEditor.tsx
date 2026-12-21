import { Plus, X } from "lucide-react";
import { VariableInput } from "../common/VariableInput";
import styles from "../../styles/components/editors/KeyValueEditor.module.css";

export interface KeyValuePair {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

interface KeyValueEditorProps {
  pairs: KeyValuePair[];
  onChange: (pairs: KeyValuePair[]) => void;
  variables: string[];
  placeholder?: {
    key: string;
    value: string;
  };
}

export function KeyValueEditor({
  pairs,
  onChange,
  variables,
  placeholder = { key: "Key", value: "Value" }
}: KeyValueEditorProps) {
  const addPair = () => {
    const newPair: KeyValuePair = {
      id: `${Date.now()}-${Math.random()}`,
      key: "",
      value: "",
      enabled: true
    };
    onChange([...pairs, newPair]);
  };

  const updatePair = (id: string, field: keyof KeyValuePair, value: string | boolean) => {
    onChange(pairs.map(pair => (pair.id === id ? { ...pair, [field]: value } : pair)));
  };

  const removePair = (id: string) => {
    onChange(pairs.filter(pair => pair.id !== id));
  };

  return (
    <div className={styles.editor}>
      <div className={styles.header}>
        <span />
        <span>{placeholder.key}</span>
        <span>{placeholder.value}</span>
        <span />
      </div>

      <div className={styles.rows}>
        {pairs.map(pair => (
          <div key={pair.id} className={styles.row}>
            <label className={styles.toggle}>
              <input
                type="checkbox"
                aria-label="Enabled"
                checked={pair.enabled}
                onChange={e => updatePair(pair.id, "enabled", e.target.checked)}
                className={styles.checkbox}
              />
            </label>
            <input
              type="text"
              value={pair.key}
              onChange={e => updatePair(pair.id, "key", e.target.value)}
              placeholder={placeholder.key}
              className={styles.keyInput}
            />
            <VariableInput
              value={pair.value}
              onChange={value => updatePair(pair.id, "value", value)}
              variables={variables}
              placeholder={placeholder.value}
            />
            <button
              onClick={() => removePair(pair.id)}
              data-variant="icon"
              title="Remove"
              aria-label="Remove"
              type="button"
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      <button onClick={addPair} className={styles.addButton} type="button">
        <Plus size={14} />
        Add {placeholder.key}
      </button>
    </div>
  );
}
