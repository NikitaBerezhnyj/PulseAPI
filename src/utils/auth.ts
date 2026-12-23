import { IHttpRequest } from "../types/http";

export type AuthMode = "none" | "bearer" | "basic";

export interface AuthState {
  mode: AuthMode;
  token: string;
  user: string;
  password: string;
}

export const findHeader = (headers: Record<string, string> | undefined, name: string) =>
  Object.keys(headers ?? {}).find(key => key.toLowerCase() === name.toLowerCase());

const toBase64 = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));

const fromBase64 = (text: string) => {
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(text), c => c.charCodeAt(0)));
  } catch {
    return null;
  }
};

export function readAuth(headers: Record<string, string> | undefined): AuthState {
  const key = findHeader(headers, "Authorization");
  const value = key ? (headers?.[key] ?? "").trim() : "";
  const empty = { mode: "none" as AuthMode, token: "", user: "", password: "" };
  if (/^bearer\s/i.test(value)) {
    return { ...empty, mode: "bearer", token: value.replace(/^bearer\s+/i, "") };
  }
  if (/^basic\s/i.test(value)) {
    const decoded = fromBase64(value.replace(/^basic\s+/i, ""));
    if (decoded !== null) {
      const colon = decoded.indexOf(":");
      return {
        ...empty,
        mode: "basic",
        user: colon === -1 ? decoded : decoded.slice(0, colon),
        password: colon === -1 ? "" : decoded.slice(colon + 1)
      };
    }
  }
  return empty;
}

function authorization(auth: AuthState): string | null {
  if (auth.mode === "bearer") return `Bearer ${auth.token}`;
  if (auth.mode !== "basic") return null;
  const credentials = `${auth.user}:${auth.password}`;
  return `Basic ${toBase64(credentials)}`;
}

export function withAuth(request: IHttpRequest, auth: AuthState): IHttpRequest {
  const headers = { ...request.request.headers };
  const key = findHeader(headers, "Authorization") ?? "Authorization";
  const value = authorization(auth);
  if (value === null) delete headers[key];
  else headers[key] = value;
  return { ...request, request: { ...request.request, headers } };
}

export function withContentType(request: IHttpRequest, type: "json" | "xml"): IHttpRequest {
  const headers = request.request.headers;
  if (findHeader(headers, "Content-Type")) return request;
  const value = type === "json" ? "application/json" : "application/xml";
  return {
    ...request,
    request: { ...request.request, headers: { ...headers, "Content-Type": value } }
  };
}
