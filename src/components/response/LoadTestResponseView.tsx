import { ILoadTestResult } from "../../types/load-test";
import styles from "../../styles/components/response/LoadTestResponseView.module.css";

interface Props {
  data: ILoadTestResult;
  progress?: number;
  running?: boolean;
}

const ms = (value: number) => `${value.toFixed(value < 10 ? 2 : 0)} ms`;

export function LoadTestResponseView({ data, progress = 0, running = false }: Props) {
  const codes = Object.entries(data.statusCodes);
  const maxCount = Math.max(1, ...codes.map(([, count]) => count));
  const percentiles: [string, number][] = [
    ["min", data.minResponseTimeMs],
    ["avg", data.avgResponseTimeMs],
    ["p50", data.p50ResponseTimeMs],
    ["p95", data.p95ResponseTimeMs],
    ["p99", data.p99ResponseTimeMs],
    ["max", data.maxResponseTimeMs]
  ];

  return (
    <div className={styles.view}>
      {running && (
        <div
          className={styles.progress}
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
        >
          <div className={styles.progressFill} style={{ width: `${progress * 100}%` }} />
        </div>
      )}

      <div className={styles.numbers}>
        <KeyNumber label="requests/sec" value={data.requestsPerSecond.toFixed(1)} />
        <KeyNumber label="succeeded" value={data.successful} tone={styles.success} />
        <KeyNumber
          label="failed"
          value={data.failed}
          tone={data.failed ? styles.failed : undefined}
        />
      </div>

      <table className={styles.percentiles}>
        <thead>
          <tr>
            {percentiles.map(([label]) => (
              <th key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {percentiles.map(([label, value]) => (
              <td key={label}>{ms(value)}</td>
            ))}
          </tr>
        </tbody>
      </table>

      {codes.length > 0 && (
        <section>
          <h4 className={styles.heading}>Status codes</h4>
          {codes.map(([code, count]) => (
            <div key={code} className={styles.barRow}>
              <span className={styles.code}>{code}</span>
              <span className={styles.track}>
                <span
                  className={`${styles.bar} ${Number(code) < 400 ? styles.barOk : styles.barBad}`}
                  style={{ width: `${(count / maxCount) * 100}%` }}
                />
              </span>
              <span className={styles.count}>{count}</span>
            </div>
          ))}
        </section>
      )}

      {data.errors.length > 0 && (
        <section>
          <h4 className={styles.heading}>Errors</h4>
          <pre className={styles.errorList}>{data.errors.join("\n")}</pre>
        </section>
      )}
    </div>
  );
}

function KeyNumber({
  label,
  value,
  tone
}: {
  label: string;
  value: React.ReactNode;
  tone?: string;
}) {
  return (
    <div className={styles.number}>
      <span className={`${styles.value} ${tone ?? ""}`}>{value}</span>
      <span className={styles.label}>{label}</span>
    </div>
  );
}
