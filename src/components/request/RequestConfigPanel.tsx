import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { HeadersSection } from "./HeadersSection";
import { BodySection } from "./BodySection";
import { AuthSection } from "./AuthSection";
import { ChecksSection } from "./ChecksSection";
import { ParamsSection } from "./ParamsSection";
import styles from "../../styles/components/request/RequestConfigPanel.module.css";
import { IHttpRequest } from "../../types/http";
import { readAuth } from "../../utils/auth";
import { formatSize } from "../../utils/format";

interface RequestConfigPanelProps {
  request: IHttpRequest;
  variables: string[];
  onChange: (request: IHttpRequest) => void;
}

const SECTIONS = ["Params", "Headers", "Auth", "Body", "Checks"] as const;

type Section = (typeof SECTIONS)[number];

interface Summary {
  count: number | null;
  text: string;
}

const HINTS: Partial<Record<Section, string>> = {
  Params: "Added to the URL as ?key=value.",
  Headers: "Unchecked rows stay in the file but are not sent.",
  Auth: "Writes the Authorization header for you.",
  Body: "Content-Type is set when it is missing."
};

const AUTH_LABELS = { none: "", bearer: "Bearer token", basic: "Basic" };

function describeBody(body: string): string {
  const text = body.trim();
  if (!text) return "";
  const size = formatSize(new TextEncoder().encode(body).length);
  if (text.startsWith("<")) return `${text.startsWith("< ") ? "File" : "XML"} · ${size}`;
  if (text.startsWith("{") || text.startsWith("[")) return `JSON · ${size}`;
  return `Text · ${size}`;
}

function summarize(request: IHttpRequest): Record<Section, Summary> {
  const query = request.request.url.split("?")[1] ?? "";
  const params = query
    .split("&")
    .map(pair => pair.split("=")[0].trim())
    .filter(Boolean);
  const headers = Object.entries(request.request.headers ?? {})
    .filter(([key, value]) => key.trim() !== "" && value)
    .map(([key]) => key);
  const auth = AUTH_LABELS[readAuth(request.request.headers).mode];
  const body = describeBody(request.request.body ?? "");
  const checks = request.checks.map(c => c.raw.replace(/^#\s*expect:\s*/, ""));
  const captures = request.captures.length;
  const checkText = [...checks, captures ? `${captures} capture${captures > 1 ? "s" : ""}` : ""]
    .filter(Boolean)
    .join(", ");

  return {
    Params: { count: params.length, text: params.join(", ") },
    Headers: { count: headers.length, text: headers.join(", ") },
    Auth: { count: null, text: auth },
    Body: { count: null, text: body },
    Checks: { count: checks.length + captures, text: checkText }
  };
}

export function RequestConfigPanel({ request, variables, onChange }: RequestConfigPanelProps) {
  const summaries = summarize(request);
  const [initiallyOpen] = useState(() =>
    Object.fromEntries(SECTIONS.map(name => [name, summaries[name].text !== ""]))
  );
  const [toggled, setToggled] = useState<Partial<Record<Section, boolean>>>({});

  const isOpen = (name: Section) => toggled[name] ?? initiallyOpen[name];

  const body = (name: Section) => {
    switch (name) {
      case "Params":
        return <ParamsSection request={request} variables={variables} onChange={onChange} />;
      case "Headers":
        return <HeadersSection request={request} variables={variables} onChange={onChange} />;
      case "Auth":
        return <AuthSection request={request} variables={variables} onChange={onChange} />;
      case "Body":
        return <BodySection request={request} variables={variables} onChange={onChange} />;
      case "Checks":
        return <ChecksSection request={request} onChange={onChange} />;
    }
  };

  return (
    <div className={styles.panel}>
      {SECTIONS.map(name => {
        const open = isOpen(name);
        const { count, text } = summaries[name];
        return (
          <section key={name} className={styles.section}>
            <h2 className={styles.heading}>
              <button
                type="button"
                id={`section-${name}`}
                className={styles.header}
                aria-expanded={open}
                aria-controls={`section-body-${name}`}
                onClick={() => setToggled(prev => ({ ...prev, [name]: !open }))}
              >
                {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                <span className={styles.title}>{name}</span>
                {!!count && <span className={styles.count}>{count}</span>}
                {!open && (
                  <span className={text ? styles.summary : styles.none}>{text || "None"}</span>
                )}
              </button>
            </h2>
            <div
              id={`section-body-${name}`}
              role="region"
              aria-labelledby={`section-${name}`}
              className={styles.body}
              hidden={!open}
            >
              {HINTS[name] && <p className={styles.hint}>{HINTS[name]}</p>}
              {body(name)}
            </div>
          </section>
        );
      })}
    </div>
  );
}
