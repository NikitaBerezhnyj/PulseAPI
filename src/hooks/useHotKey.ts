import { useEffect } from "react";

type KeyCallbackMap = {
  [key: string]: (event: KeyboardEvent) => void;
};

const PUNCTUATION: Record<string, string> = { Slash: "/", Comma: ",", Backquote: "`" };

// on a Cyrillic or other non-Latin layout Ctrl+K arrives as Ctrl+л, so read the physical key
const shortcutKey = (e: KeyboardEvent) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return e.key;
  if (/^[a-z]$/i.test(e.key)) return e.key.toLowerCase();
  if (e.code.startsWith("Key")) return e.code.slice(3).toLowerCase();
  return PUNCTUATION[e.code] ?? e.key;
};

export const useHotKey = (
  keyCallbacks: KeyCallbackMap,
  ref?: React.RefObject<HTMLElement | null>,
  enabled: boolean = true
) => {
  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      if (!ref && document.querySelector('[aria-modal="true"]')) return;
      if (!ref?.current || ref.current.contains(e.target as Node)) {
        const callback = keyCallbacks[e.key] ?? keyCallbacks[shortcutKey(e)];
        if (callback) callback(e);
      }
    };

    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
    };
  }, [keyCallbacks, ref, enabled]);
};
