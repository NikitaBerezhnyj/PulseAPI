import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { json } from "@codemirror/lang-json";
import { xml } from "@codemirror/lang-xml";
import { EditorView } from "@codemirror/view";
import { IHttpResponse } from "../../types/http";
import type { IRunReport } from "../../types/run";
import { CodeEditor } from "../editors/CodeEditor";
import styles from "../../styles/components/response/HttpResponseView.module.css";

interface Props {
  data: IHttpResponse;
  report?: IRunReport;
}

type Tab = "body" | "headers" | "checks";


const WRAP = EditorView.lineWrapping;

function languageFor(contentType: string) {
  const type = contentType.toLowerCase();
  if (type.includes("json")) return [json(), WRAP];
  if (type.includes("xml")) return [xml(), WRAP];
  return [WRAP];
}

function prettify(body: string, contentType: string): string {
  if (!contentType.toLowerCase().includes("json")) return body;
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

export function HttpResponseView({ data, report }: Props) {
  const [tab, setTab] = useState<Tab>("body");
  const [pretty, setPretty] = useState(true);
  const [copied, setCopied] = useState(false);

  const hasChecks =
    !!report &&
    (report.checks.length > 0 || report.captured.length > 0 || report.unresolved.length > 0);
  const activeTab = tab === "checks" && !hasChecks ? "body" : tab;

  const contentType = data.headers.find(([k]) => k.toLowerCase() === "content-type")?.[1] ?? "";
  const extensions = useMemo(() => languageFor(contentType), [contentType]);
  const text = useMemo(
    () => (pretty ? prettify(data.body, contentType) : data.body),
    [data.body, contentType, pretty]
  );

  const copy = async () => {
    await navigator.clipboard.writeText(data.body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const tabs: Tab[] = hasChecks ? ["body", "headers", "checks"] : ["body", "headers"];
  const failedChecks = report?.checks.filter(c => !c.passed).length ?? 0;
  const counts: Record<Tab, number | null> = {
    body: null,
    headers: data.headers.length,
    checks: report?.checks.length ?? null
  };
  const labels: Record<Tab, string> = { body: "Body", headers: "Headers", checks: "Checks" };

  return (
    <div className={styles.view}>
      <div className={styles.tabs}>
        {tabs.map(t => (
          <button
            key={t}
            type="button"
            className={`${styles.tab} ${activeTab === t ? styles.active : ""}`}
            onClick={() => setTab(t)}
          >
            {labels[t]}
            {counts[t] !== null && (
              <span className={`${styles.count} ${t === "checks" && failedChecks ? styles.failed : ""}`}>
                {counts[t]}
              </span>
            )}
          </button>
        ))}
        {activeTab === "body" && !data.is_binary && (
          <div className={styles.actions}>
            <button type="button" className={styles.tab} onClick={() => setPretty(p => !p)}>
              {pretty ? "Raw" : "Pretty"}
            </button>
            <button type="button" className={styles.tab} onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>

      <div className={styles.panel}>
        {activeTab === "body" &&
          (data.is_binary ? (
            <p className={styles.notice}>Binary response ({data.size} bytes), not shown.</p>
          ) : (
            <CodeEditor
              value={text}
              readOnly
              extensions={extensions}
              minHeight="100%"
              maxHeight="100%"
            />
          ))}

        {activeTab === "headers" && (
          <dl className={styles.headers}>
            {data.headers.map(([k, v], i) => (
              <div key={i} className={styles.headerRow}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}

        {activeTab === "checks" && report && <ChecksTab report={report} />}
      </div>
    </div>
  );
}

export function ChecksTab({ report }: { report: IRunReport }) {
  const checks = [...report.checks].sort((a, b) => Number(a.passed) - Number(b.passed));
  return (
    <div className={styles.checks}>
      {report.unresolved.length > 0 && (
        <p className={styles.warning}>Unresolved variables: {report.unresolved.join(", ")}</p>
      )}
      {checks.map((c, i) => (
        <div key={i} className={`${styles.check} ${c.passed ? styles.pass : styles.fail}`}>
          {c.passed ? <Check size={14} /> : <X size={14} />}
          <span className={styles.message}>{c.message}</span>
          {c.actual !== null && <span className={styles.actual}>{c.actual}</span>}
        </div>
      ))}
      {report.captured.length > 0 && (
        <>
          <h4>Captured</h4>
          {report.captured.map(([name, value]) => (
            <div key={name} className={styles.check}>
              <span className={styles.message}>{name}</span>
              <span className={styles.actual}>{value}</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
