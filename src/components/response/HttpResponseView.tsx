import { useMemo, useState, type KeyboardEvent } from "react";
import { Check, X } from "lucide-react";
import { json } from "@codemirror/lang-json";
import { xml } from "@codemirror/lang-xml";
import { EditorView } from "@codemirror/view";
import { IHttpResponse } from "../../types/http";
import type { ICheckResult, IRunReport } from "../../types/run";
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
  const formatted = useMemo(() => prettify(data.body, contentType), [data.body, contentType]);
  const text = pretty ? formatted : data.body;

  const copy = async () => {
    await navigator.clipboard.writeText(data.body);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const tabs: Tab[] = hasChecks ? ["body", "headers", "checks"] : ["body", "headers"];
  const failures = report?.checks.filter(c => !c.passed) ?? [];
  const failedChecks = failures.length;
  const counts: Record<Tab, number | null> = {
    body: null,
    headers: data.headers.length,
    checks: report?.checks.length ?? null
  };
  const labels: Record<Tab, string> = { body: "Body", headers: "Headers", checks: "Checks" };

  const handleArrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    const next = tabs[(tabs.indexOf(activeTab) + step + tabs.length) % tabs.length];
    setTab(next);
    e.currentTarget.querySelector<HTMLElement>(`#response-tab-${next}`)?.focus();
  };

  return (
    <div className={styles.view}>
      {activeTab !== "checks" && failedChecks > 0 && (
        <div className={styles.failures}>
          {failures.map((c, i) => (
            <CheckRow key={i} check={c} />
          ))}
        </div>
      )}
      <div className={styles.tabs}>
        <div className={styles.tablist} role="tablist" onKeyDown={handleArrows}>
          {tabs.map(t => (
            <button
              key={t}
              id={`response-tab-${t}`}
              type="button"
              role="tab"
              aria-selected={activeTab === t}
              aria-controls="response-panel"
              tabIndex={activeTab === t ? 0 : -1}
              className={`${styles.tab} ${activeTab === t ? styles.active : ""}`}
              onClick={() => setTab(t)}
            >
              {labels[t]}
              {counts[t] !== null && (
                <span
                  className={`${styles.count} ${t === "checks" && failedChecks ? styles.failed : ""}`}
                >
                  {counts[t]}
                </span>
              )}
            </button>
          ))}
        </div>
        {activeTab === "body" && !data.is_binary && (
          <div className={styles.actions}>
            {formatted !== data.body && (
              <button type="button" className={styles.action} onClick={() => setPretty(p => !p)}>
                {pretty ? "Raw" : "Pretty"}
              </button>
            )}
            <button type="button" className={styles.action} onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>

      <div
        className={styles.panel}
        id="response-panel"
        role="tabpanel"
        aria-labelledby={`response-tab-${activeTab}`}
      >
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

function CheckRow({ check }: { check: ICheckResult }) {
  return (
    <div className={`${styles.check} ${check.passed ? styles.pass : styles.fail}`}>
      {check.passed ? <Check size={14} /> : <X size={14} />}
      <span className={styles.message}>{check.message}</span>
      {check.actual !== null && <span className={styles.actual}>{check.actual}</span>}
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
        <CheckRow key={i} check={c} />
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
