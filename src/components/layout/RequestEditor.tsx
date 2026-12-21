import { useEffect, useRef, useState, useCallback, type MutableRefObject } from "react";
import styles from "../../styles/components/layout/RequestEditor.module.css";
import { HttpMethod, IHttpRequest } from "../../types/http";
import { VariableInput } from "../common/VariableInput";
import { Check, Copy } from "lucide-react";
import { RequestConfigPanel } from "../request/RequestConfigPanel";
import { useHotKey } from "../../hooks/useHotKey";

interface RequestEditorProps {
  request: IHttpRequest | null;
  variables: string[] | null;
  onChange: (request: IHttpRequest) => void;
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
}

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
  onSend,
  onTest,
  sending,
  onCancel,
  onCopyCurl,
  loadTestRunning,
  loadTestProgress,
  loadTestHint,
  onCancelTest,
  editStateRef
}: RequestEditorProps) {
  const [draft, setDraft] = useState<IHttpRequest | null>(null);
  const [copied, setCopied] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<IHttpRequest | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const flush = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = null;
    const pending = pendingRef.current;
    pendingRef.current = null;
    editStateRef.current.dirty = false;
    if (pending) onChangeRef.current(pending);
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
      if (e.ctrlKey) {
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

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <select
          name="method"
          id="method"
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
          placeholder="https://example.com"
          disabled={!draft}
        />
        <button
          data-variant="primary"
          disabled={!draft || sending}
          onClick={handleSend}
          title="Send (Ctrl+Enter)"
        >
          {sending ? "Sending..." : "Send"}
        </button>
        <button disabled={!draft || loadTestRunning} onClick={handleTest} title={loadTestHint}>
          {loadTestRunning ? `Testing ${Math.round(loadTestProgress * 100)}%` : "Test"}
        </button>
        {loadTestRunning && <button onClick={onCancelTest}>Cancel test</button>}
        <button disabled={!draft} onClick={handleCopyCurl} title="Copy request as curl command">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          <span>{copied ? "Copied" : "Copy as curl"}</span>
        </button>
        {sending && draft && <button onClick={() => onCancel(draft)}>Cancel</button>}
      </div>
      <div className={styles.editor}>
        {!draft ? (
          <div className={styles.emptyState}>
            <h2>No active request selected</h2>
            <p>Please select a request from the list or create a new one to start editing.</p>
          </div>
        ) : (
          <RequestConfigPanel
            request={draft}
            variables={variables ?? []}
            onChange={handleDraftChange}
          />
        )}
      </div>
    </div>
  );
}

export default RequestEditor;
