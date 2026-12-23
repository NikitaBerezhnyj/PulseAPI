import { KeyValuePair } from "../components/editors/KeyValueEditor";

export function parseHeaders(headers?: Record<string, string>): KeyValuePair[] {
  if (!headers) {
    return [];
  }

  return Object.entries(headers).map(([key, value], index) => ({
    id: `header-${key}-${index}-${Date.now()}`,
    key,
    value,
    enabled: true
  }));
}

export function serializeHeaders(pairs: KeyValuePair[]): Record<string, string> {
  return pairs
    .filter(h => h.enabled && h.key.trim() !== "")
    .reduce<Record<string, string>>((acc, h) => {
      acc[h.key.trim()] = h.value;
      return acc;
    }, {});
}

function splitUrl(url: string) {
  const hash = url.indexOf("#");
  const beforeHash = hash === -1 ? url : url.slice(0, hash);
  const fragment = hash === -1 ? "" : url.slice(hash);
  const question = beforeHash.indexOf("?");
  return {
    base: question === -1 ? beforeHash : beforeHash.slice(0, question),
    query: question === -1 ? "" : beforeHash.slice(question + 1),
    fragment
  };
}

// {{variables}} must reach the file as written, so only the text around them is encoded
const encodeKeepingVariables = (text: string) =>
  text
    .split(/(\{\{[^{}]*\}\})/)
    .map((part, i) => (i % 2 ? part : encodeURIComponent(part)))
    .join("");

export function parseUrlParams(url: string): KeyValuePair[] {
  const params: KeyValuePair[] = [];
  new URLSearchParams(splitUrl(url).query).forEach((value, key) => {
    params.push({
      id: `param-${key}-${params.length}-${Date.now()}`,
      key,
      value,
      enabled: true
    });
  });
  return params;
}

export function serializeUrlParams(pairs: KeyValuePair[]): string {
  return pairs
    .filter(p => p.enabled && p.key.trim() !== "")
    .map(p => `${encodeKeepingVariables(p.key.trim())}=${encodeKeepingVariables(p.value)}`)
    .join("&");
}

export function updateUrlWithParams(url: string, params: KeyValuePair[]): string {
  const { base, fragment } = splitUrl(url);
  const query = serializeUrlParams(params);
  const search = query ? `?${query}` : "";
  return `${base}${search}${fragment}`;
}

export function getBaseUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    urlObj.search = "";
    return urlObj.toString();
  } catch {
    return url.split("?")[0];
  }
}
