import { useResizable } from "../../hooks/useResizable";
import { ResponseData } from "../../types/response";
import styles from "../../styles/components/layout/ResponseViewer.module.css";
import { HttpResponseView } from "../response/HttpResponseView";
import { formatDuration, formatSize } from "../../utils/format";
import { LoadTestResponseView } from "../response/LoadTestResponseView";

interface ResponseViewerProps {
  response: ResponseData;
}

export function ResponseViewer({ response }: ResponseViewerProps) {
  const {
    size: height,
    isResizing,
    handleMouseDown
  } = useResizable({
    direction: "vertical",
    minSize: 120,
    maxSize: 600,
    defaultSize: 250
  });

  if (!response) {
    return (
      <div className={styles.panel} style={{ height }}>
        <div
          className={`${styles.resizer} ${isResizing ? styles.resizing : ""}`}
          onMouseDown={handleMouseDown}
        />
        <div className={styles.content}>
          <div className={styles.header}>
            <h3>Response</h3>
          </div>
          <div className={styles.body}>
            <p>No response yet. Please send a request.</p>
          </div>
        </div>
      </div>
    );
  }

  if (response.type === "error") {
    return (
      <div className={styles.panel} style={{ height }}>
        <div
          className={`${styles.resizer} ${isResizing ? styles.resizing : ""}`}
          onMouseDown={handleMouseDown}
        />
        <div className={styles.content}>
          <div className={styles.header}>
            <h3>Request failed</h3>
          </div>
          <div className={`${styles.body} ${styles.errorBody}`}>
            <pre>{response.message}</pre>
          </div>
        </div>
      </div>
    );
  }

  const contentType =
    response.type === "http"
      ? response.data.headers.find(([k]) => k.toLowerCase() === "content-type")?.[1]
      : undefined;

  const statusClass =
    response.type === "http" ? (styles[`status${Math.floor(response.data.status / 100)}xx`] ?? styles.statusOther) : "";

  return (
    <div className={styles.panel} style={{ height }}>
      <div
        className={`${styles.resizer} ${isResizing ? styles.resizing : ""}`}
        onMouseDown={handleMouseDown}
      />

      <div className={styles.content}>
        <div className={styles.header}>
          <h3>{response.type === "http" ? "Response" : "Load Test Results"}</h3>

          <div className={styles.meta}>
            {response.type === "http" && (
              <>
                <span className={`${styles.status} ${statusClass}`}>{response.data.status}</span>

                <span className={styles.time}>{formatDuration(response.data.time_ms)}</span>

                <span className={styles.time}>{formatSize(response.data.size)}</span>

                {contentType && <span className={styles.type}>{contentType}</span>}
              </>
            )}

            {response.type === "load-test" && (
              <>
                <span className={styles.status}>
                  {response.running ? "Running..." : "Completed"}
                </span>
                <span
                  className={styles.time}
                  title={`${response.data.totalDurationMs.toFixed(2)} ms`}
                >
                  {formatDuration(response.data.totalDurationMs)}
                </span>
              </>
            )}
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
    </div>
  );
}
