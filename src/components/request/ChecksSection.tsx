import { Plus, X } from "lucide-react";
import { IHttpRequest } from "../../types/http";
import {
  CAPTURE_SOURCES,
  CHECK_OPS,
  CHECK_TARGETS,
  CaptureFields,
  CheckFields,
  captureProblem,
  checkProblem,
  directiveLines,
  formatCaptureLine,
  formatCheckLine,
  parseCaptureLine,
  parseCheckLine,
  withDirectives
} from "../../utils/checks";
import styles from "../../styles/components/request/ChecksSection.module.css";

interface ChecksSectionProps {
  request: IHttpRequest;
  onChange: (request: IHttpRequest) => void;
}

const replaceAt = (lines: string[], index: number, line: string) =>
  lines.map((l, i) => (i === index ? line : l));

export function ChecksSection({ request, onChange }: ChecksSectionProps) {
  const { checks, captures } = directiveLines(request);
  const save = (nextChecks: string[], nextCaptures: string[]) =>
    onChange(withDirectives(request, nextChecks, nextCaptures));

  const rawText = (line: string, key: string) =>
    line
      .trim()
      .replace(/^#\s*/, "")
      .replace(new RegExp(`^${key}:\\s*`), "");

  return (
    <div className={styles.section}>
      <div className={styles.group}>
        <div className={styles.title}>Expect</div>
        <p className={styles.hint}>
          Runs after every Send. A failed check turns the response red. JSON paths use dots and [n],
          like data.items[0].id.
        </p>
        {checks.map((line, i) => {
          const fields = parseCheckLine(line);
          const update = (patch: Partial<CheckFields>) => {
            if (!fields) return;
            const next = { ...fields, ...patch };
            save(replaceAt(checks, i, formatCheckLine(next)), captures);
          };
          const problem = fields ? checkProblem(fields) : "Not a valid expect line";
          return (
            <div key={i} className={styles.rowBlock}>
              <div className={styles.row}>
                {fields ? (
                  <>
                    <select
                      className={styles.select}
                      value={fields.target}
                      onChange={e => update({ target: e.target.value, name: "" })}
                    >
                      {CHECK_TARGETS.map(t => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    {(fields.target === "header" || fields.target === "json") && (
                      <input
                        className={styles.input}
                        value={fields.name}
                        placeholder={fields.target === "json" ? "data.items[0].id" : "Header-Name"}
                        onChange={e => update({ name: e.target.value })}
                      />
                    )}
                    <select
                      className={styles.select}
                      value={fields.op}
                      onChange={e => update({ op: e.target.value })}
                    >
                      {CHECK_OPS.map(o => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                    {fields.op !== "exists" && fields.op !== "!exists" && (
                      <input
                        className={styles.input}
                        value={fields.value}
                        placeholder="Value"
                        onChange={e => update({ value: e.target.value })}
                      />
                    )}
                  </>
                ) : (
                  <input
                    className={`${styles.input} ${styles.invalid}`}
                    value={rawText(line, "expect")}
                    onChange={e =>
                      save(replaceAt(checks, i, `# expect: ${e.target.value}`), captures)
                    }
                  />
                )}
                <button
                  data-variant="icon"
                  title="Remove check"
                  aria-label="Remove check"
                  onClick={() =>
                    save(
                      checks.filter((_, j) => j !== i),
                      captures
                    )
                  }
                >
                  <X size={14} />
                </button>
              </div>
              {problem && <div className={styles.error}>{problem}</div>}
            </div>
          );
        })}
        <button
          className={styles.add}
          onClick={() => save([...checks, "# expect: status == 200"], captures)}
        >
          <Plus size={14} /> Add check
        </button>
      </div>

      <div className={styles.group}>
        <div className={styles.title}>Capture</div>
        <p className={styles.hint}>
          Saves a value from the response as a variable. Later requests use it as {"{{name}}"}.
        </p>
        {captures.map((line, i) => {
          const fields = parseCaptureLine(line);
          const update = (patch: Partial<CaptureFields>) => {
            if (!fields) return;
            save(checks, replaceAt(captures, i, formatCaptureLine({ ...fields, ...patch })));
          };
          const problem = fields ? captureProblem(fields) : "Not a valid capture line";
          return (
            <div key={i} className={styles.rowBlock}>
              <div className={styles.row}>
                {fields ? (
                  <>
                    <input
                      className={styles.input}
                      value={fields.name}
                      placeholder="variable"
                      onChange={e => update({ name: e.target.value })}
                    />
                    <select
                      className={styles.select}
                      value={fields.source}
                      onChange={e => update({ source: e.target.value })}
                    >
                      {CAPTURE_SOURCES.map(s => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                    <input
                      className={styles.input}
                      value={fields.path}
                      placeholder={fields.source === "json" ? "data.token" : "Header-Name"}
                      onChange={e => update({ path: e.target.value })}
                    />
                  </>
                ) : (
                  <input
                    className={`${styles.input} ${styles.invalid}`}
                    value={rawText(line, "capture")}
                    onChange={e =>
                      save(checks, replaceAt(captures, i, `# capture: ${e.target.value}`))
                    }
                  />
                )}
                <button
                  data-variant="icon"
                  title="Remove capture"
                  aria-label="Remove capture"
                  onClick={() =>
                    save(
                      checks,
                      captures.filter((_, j) => j !== i)
                    )
                  }
                >
                  <X size={14} />
                </button>
              </div>
              {problem && <div className={styles.error}>{problem}</div>}
            </div>
          );
        })}
        <button
          className={styles.add}
          onClick={() => save(checks, [...captures, "# capture: value = json.id"])}
        >
          <Plus size={14} /> Add capture
        </button>
      </div>
    </div>
  );
}
