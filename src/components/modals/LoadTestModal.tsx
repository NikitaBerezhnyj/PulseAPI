import { useState, useEffect } from "react";
import { X, Play } from "lucide-react";
import styles from "../../styles/components/modals/LoadTestModal.module.css";
import { useDialog } from "../../hooks/useDialog";

interface LoadTestConfig {
  totalRequests: number;
  durationSecs: number;
  concurrent: number;
}

interface LoadTestModalProps {
  isOpen: boolean;
  initialValues: LoadTestConfig;
  onClose: () => void;
  onRun: (values: LoadTestConfig) => void;
}

export function LoadTestModal({ isOpen, initialValues, onClose, onRun }: LoadTestModalProps) {
  const [values, setValues] = useState<LoadTestConfig>(initialValues);

  const dialog = useDialog(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setValues(initialValues);
    }
  }, [isOpen, initialValues]);

  const isValid = values.totalRequests > 0 && values.durationSecs > 0 && values.concurrent > 0;

  if (!isOpen) return null;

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
        aria-labelledby="load-test-title"
      >
        <div className={styles.header}>
          <h2 id="load-test-title">Load test</h2>
          <button data-variant="icon" onClick={onClose} title="Close" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.variablesList}>
            <div className={styles.field}>
              <label htmlFor="load-total">Total requests</label>
              <input
                id="load-total"
                type="number"
                min={1}
                className={styles.variableInput}
                value={values.totalRequests}
                onChange={e => setValues(v => ({ ...v, totalRequests: Number(e.target.value) }))}
              />
              <span className={styles.hint}>Total number of requests to execute</span>
            </div>

            <div className={styles.field}>
              <label htmlFor="load-duration">Duration (seconds)</label>
              <input
                id="load-duration"
                type="number"
                min={1}
                className={styles.variableInput}
                value={values.durationSecs}
                onChange={e => setValues(v => ({ ...v, durationSecs: Number(e.target.value) }))}
              />
              <span className={styles.hint}>Maximum duration of the test</span>
            </div>

            <div className={styles.field}>
              <label htmlFor="load-concurrent">Concurrent users</label>
              <input
                id="load-concurrent"
                type="number"
                min={1}
                className={styles.variableInput}
                value={values.concurrent}
                onChange={e => setValues(v => ({ ...v, concurrent: Number(e.target.value) }))}
              />
              <span className={styles.hint}>Number of parallel requests</span>
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button className={styles.closeFooterButton} onClick={onClose}>
            Cancel
          </button>
          <button className={styles.saveButton} disabled={!isValid} onClick={() => onRun(values)}>
            <Play size={16} />
            <span>Run load test</span>
          </button>
        </div>
      </div>
    </div>
  );
}
