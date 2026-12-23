import { useEffect, useRef, useState, useCallback, type MutableRefObject } from "react";
import styles from "../../styles/components/layout/RequestEditor.module.css";
import { HttpMethod, IHttpRequest } from "../../types/http";
import { VariableInput } from "../common/VariableInput";
import { Check, Copy, PanelBottom } from "lucide-react";
import { RequestConfigPanel } from "../request/RequestConfigPanel";
import { useHotKey } from "../../hooks/useHotKey";

interface RequestEditorProps {
  request: IHttpRequest | null;
  variables: string[] | null;
  onChange: (request: IHttpRequest) => void | Promise<void>;
  onSaveStateChange: (state: SaveState) => void;
  environments: string[];
  environment: string | null;
  onEnvironmentChange: (name: string | null) => void;
  onSend: (request: IHttpRequest) => void;
  onTest: (request: IHttpRequest) => void;
  sending: boolean;
  onCancel: (request: IHttpRequest) => void;
  onCopyCurl: (request: IHttpRequest) => Promise<void>;
  loadTestRunning: boolean;
  loadTestProgress: number;
  loadTestHint: string;
  onCancelTest: () => void;
  editStateRef: MutableRefObject<EditState>;
  responseVisible: boolean;
  onToggleResponse: () => void;
}

export type SaveState = "saved" | "saving" | "failed";

export interface EditState {
  dirty: boolean;
  discard: () => void;
}

const HTTP_METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

const isHttpMethod = (value: string): value is HttpMethod =>
  HTTP_METHODS.includes(value as HttpMethod);

function RequestEditor({
  request,
  variables,
  onChange,
  onSaveStateChange,
  environments,
  environment,
  onEnvironmentChange,
  onSend,
  onTest,
  sending,
  onCancel,
  onCopyCurl,
  loadTestRunning,
  loadTestProgress,
  loadTestHint,
  onCancelTest,
  editStateRef,
  responseVisible,
  onToggleResponse
}: RequestEditorProps) {
  const [draft, setDraft] = useState<IHttpRequest | null>(null);
  const [copied, setCopied] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<IHttpRequest | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onSaveStateRef = useRef(onSaveStateChange);
  onSaveStateRef.current = onSaveStateChange;

  const flush = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = null;
    const pending = pendingRef.current;
    pendingRef.current = null;
    editStateRef.current.dirty = false;
    if (!pending) return;
    const settle = (state: SaveState) => {
      if (!pendingRef.current) onSaveStateRef.current(state);
    };
    Promise.resolve(onChangeRef.current(pending)).then(
      () => settle("saved"),
      () => settle("failed")
    );
  }, []);

  editStateRef.current.discard = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = null;
    pendingRef.current = null;
    editStateRef.current.dirty = false;
  };

  useEffect(() => {
    setDraft(request);
    return flush;
  }, [request?.id, flush]);

  const scheduleSave = useCallback(
    (updated: IHttpRequest) => {
      pendingRef.current = updated;
      editStateRef.current.dirty = true;
      onSaveStateRef.current("saving");
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(flush, 400);
    },
    [flush, editStateRef]
  );

  const handleDraftChange = useCallback(
    (updated: IHttpRequest) => {
      setDraft(updated);
      scheduleSave(updated);
    },
    [scheduleSave]
  );

  const handleMethodChange = useCallback(
    (newMethod: HttpMethod) => {
      if (!draft) return;
      handleDraftChange({
        ...draft,
        request: { ...draft.request, method: newMethod }
      });
    },
    [draft, handleDraftChange]
  );

  const handleUrlChange = useCallback(
    (newUrl: string) => {
      if (!draft) return;
      handleDraftChange({
        ...draft,
        request: { ...draft.request, url: newUrl }
      });
    },
    [draft, handleDraftChange]
  );

  const handleSend = () => {
    if (!draft || sending) return;
    flush();
    onSend(draft);
  };

  const handleTest = () => {
    if (!draft || loadTestRunning) return;
    flush();
    onTest(draft);
  };

  useHotKey({
    Enter: e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        handleSend();
      }
    }
  });

  const handleCopyCurl = async () => {
    if (!draft) return;
    flush();
    try {
      await onCopyCurl(draft);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  if (!draft && !loadTestRunning) {
    return (
      <div className={styles.container}>
        <p className={styles.empty}>Pick a request on the left, or create one with New request.</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.head}>
        <div className={styles.titleRow}>
          <h2 className={styles.title} title={draft?.name}>
            {draft?.name}
          </h2>
          {environments.length > 0 && (
            <select
              aria-label="Environment"
              title="Environment from a .env file next to the .http file. Used by Send and load tests"
              className={styles.environment}
              value={environment ?? ""}
              onChange={e => onEnvironmentChange(e.target.value || null)}
            >
              <option value="">No environment</option>
              {environments.map(name => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
          <button
            className={styles.test}
            disabled={!draft || loadTestRunning}
            onClick={handleTest}
            title={loadTestHint}
          >
            {loadTestRunning ? `Load ${Math.round(loadTestProgress * 100)}%` : "Load test"}
          </button>
          {loadTestRunning && <button onClick={onCancelTest}>Cancel load test</button>}
          <button
            data-variant="icon"
            disabled={!draft}
            onClick={handleCopyCurl}
            title={copied ? "Copied" : "Copy as curl"}
            aria-label={copied ? "Copied" : "Copy as curl"}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
          </button>
          <button
            data-variant="icon"
            onClick={onToggleResponse}
            title={`${responseVisible ? "Hide" : "Show"} response (Ctrl+\`)`}
            aria-label={`${responseVisible ? "Hide" : "Show"} response`}
            aria-pressed={responseVisible}
          >
            <PanelBottom size={16} />
          </button>
        </div>
        <div className={styles.endpoint}>
          <select
            aria-label="Method"
            className={styles.method}
            data-method={draft?.request.method}
            value={draft?.request.method ?? "GET"}
            disabled={!draft}
            onChange={e => {
              const value = e.target.value;
              if (isHttpMethod(value)) handleMethodChange(value);
            }}
          >
            {HTTP_METHODS.map(m => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <VariableInput
            value={draft?.request.url ?? ""}
            onChange={handleUrlChange}
            variables={variables ?? []}
            placeholder="https://example.com or {{baseUrl}}/path"
            disabled={!draft}
          />
          {sending && draft ? (
            <button key="cancel" onClick={() => onCancel(draft)}>
              Cancel
            </button>
          ) : (
            <button
              data-variant="primary"
              disabled={!draft}
              onClick={handleSend}
              title="Send (Ctrl+Enter)"
            >
              Send
            </button>
          )}
        </div>
      </div>
      {draft && (
        <RequestConfigPanel
          key={draft.id}
          request={draft}
          variables={variables ?? []}
          onChange={handleDraftChange}
        />
      )}
    </div>
  );
}

export default RequestEditor;
