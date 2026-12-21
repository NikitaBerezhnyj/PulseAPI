import { useState, type KeyboardEvent } from "react";
import { HeadersSection } from "./HeadersSection";
import { BodySection } from "./BodySection";
import { AuthSection } from "./AuthSection";
import { ChecksSection } from "./ChecksSection";
import { ParamsSection } from "./ParamsSection";
import styles from "../../styles/components/request/RequestConfigPanel.module.css";
import { IHttpRequest } from "../../types/http";

interface RequestConfigPanelProps {
  request: IHttpRequest;
  variables: string[];
  onChange: (request: IHttpRequest) => void;
}

const TABS = ["Params", "Headers", "Auth", "Body", "Checks"] as const;

type Tab = (typeof TABS)[number];

export function RequestConfigPanel({ request, variables, onChange }: RequestConfigPanelProps) {
  const [tab, setTab] = useState<Tab>("Params");

  const query = request.request.url.split("?")[1] ?? "";
  const counts: Partial<Record<Tab, number>> = {
    Params: query.split("&").filter(pair => pair.split("=")[0].trim() !== "").length,
    Headers: Object.entries(request.request.headers ?? {}).filter(
      ([key, value]) => key.trim() !== "" && value
    ).length,
    Checks: request.checks.length + request.captures.length
  };

  const handleArrows = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next);
    e.currentTarget.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
  };

  const panel = (name: Tab) => ({
    role: "tabpanel",
    "aria-labelledby": `tab-${name}`,
    className: styles.content,
    hidden: tab !== name
  });

  return (
    <div className={styles.panel}>
      <div className={styles.tabs} role="tablist" onKeyDown={handleArrows}>
        {TABS.map(name => (
          <button
            key={name}
            id={`tab-${name}`}
            type="button"
            role="tab"
            aria-selected={tab === name}
            tabIndex={tab === name ? 0 : -1}
            className={styles.tab}
            onClick={() => setTab(name)}
          >
            {name}
            {!!counts[name] && <span className={styles.count}>{counts[name]}</span>}
          </button>
        ))}
      </div>
      {/* Params, Headers and Body stay mounted: they hold disabled rows and unused body drafts */}
      <div {...panel("Params")}>
        <ParamsSection request={request} variables={variables} onChange={onChange} />
      </div>
      <div {...panel("Headers")}>
        <HeadersSection request={request} variables={variables} onChange={onChange} />
      </div>
      <div {...panel("Body")}>
        <BodySection request={request} variables={variables} onChange={onChange} />
      </div>
      {tab === "Auth" && (
        <div {...panel("Auth")}>
          <AuthSection request={request} variables={variables} onChange={onChange} />
        </div>
      )}
      {tab === "Checks" && (
        <div {...panel("Checks")}>
          <ChecksSection request={request} onChange={onChange} />
        </div>
      )}
    </div>
  );
}
