import { Maximize2, Minimize2 } from "lucide-react";
import { useResizable } from "../../hooks/useResizable";
import { ResponseData } from "../../types/response";
import styles from "../../styles/components/layout/ResponseViewer.module.css";
import { HttpResponseView } from "../response/HttpResponseView";
import { formatDuration, formatSize, statusText } from "../../utils/format";
import { LoadTestResponseView } from "../response/LoadTestResponseView";

interface ResponseViewerProps {
  response: ResponseData;
  sending: boolean;
}

export function ResponseViewer({ response, sending }: ResponseViewerProps) {
  const maxHeight = Math.max(
    160,
    Math.min(Math.round(window.innerHeight * 0.85), window.innerHeight - 240)
  );
  const defaultHeight = Math.min(Math.round(window.innerHeight * 0.45), maxHeight);
  const {
    size: height,
    isResizing,
    handleMouseDown,
    nudge
  } = useResizable({
    direction: "vertical",
    minSize: 160,
    maxSize: maxHeight,
    defaultSize: defaultHeight
  });
  const maximized = height >= maxHeight;

  const resizer = (
    <div
      className={`${styles.resizer} ${isResizing ? styles.resizing : ""}`}
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize response"
      aria-valuenow={height}
      aria-valuemin={160}
      aria-valuemax={maxHeight}
      tabIndex={0}
      onMouseDown={handleMouseDown}
      onKeyDown={e => {
        const delta = { ArrowUp: 24, ArrowDown: -24 }[e.key];
        if (!delta) return;
        e.preventDefault();
        nudge(delta);
      }}
    />
  );

  if (!response) {
    return (
      <div className={styles.panel}>
        <p className={styles.empty} role="status">
          {sending ? (
            "Sending…"
          ) : (
            <>
              Send the request to see its response. <kbd>Ctrl+Enter</kbd>
            </>
          )}
        </p>
      </div>
    );
  }

  if (response.type === "error") {
    return (
      <div className={styles.panel} style={{ maxHeight: height }}>
        {resizer}
        <div className={styles.error}>
          <strong>Request failed</strong>
          <pre>{response.message}</pre>
          <p className={styles.advice}>
            {sending ? "Sending…" : "Check the URL, variables and connection, then send again."}
          </p>
        </div>
      </div>
    );
  }

  const strip =
    response.type === "http" ? (
      <HttpStrip response={response} />
    ) : (
      <>
        <span className={styles.status}>{response.running ? "Running…" : "Completed"}</span>
        <span title={`${response.data.totalDurationMs.toFixed(2)} ms`}>
          {formatDuration(response.data.totalDurationMs)}
        </span>
      </>
    );

  return (
    <div className={styles.panel} style={{ height }}>
      {resizer}
      <div className={styles.strip}>
        {strip}
        {sending && <span role="status">Sending…</span>}
        <div className={styles.stripActions}>
          <button
            type="button"
            data-variant="icon"
            title={maximized ? "Restore response size" : "Enlarge response"}
            aria-label={maximized ? "Restore response size" : "Enlarge response"}
            onClick={() => nudge(maximized ? defaultHeight - maxHeight : maxHeight)}
          >
            {maximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
      {response.type === "http" ? (
        <HttpResponseView data={response.data} report={response.report} />
      ) : (
        <LoadTestResponseView
          data={response.data}
          progress={response.progress}
          running={response.running}
        />
      )}
    </div>
  );
}

function HttpStrip({ response }: { response: Extract<ResponseData, { type: "http" }> }) {
  const { data, report } = response;
  const contentType = data.headers.find(([k]) => k.toLowerCase() === "content-type")?.[1];
  const statusClass = styles[`status${Math.floor(data.status / 100)}xx`] ?? "";
  const checks = report?.checks ?? [];
  const passed = checks.filter(c => c.passed).length;

  return (
    <>
      <span className={`${styles.status} ${statusClass}`}>
        {data.status} {statusText(data.status)}
      </span>
      <span>{formatDuration(data.time_ms)}</span>
      <span>{formatSize(data.size)}</span>
      {checks.length > 0 && (
        <span className={passed === checks.length ? styles.passed : styles.failed}>
          {passed}/{checks.length} passed
        </span>
      )}
      {contentType && <span className={styles.type}>{contentType}</span>}
    </>
  );
}
