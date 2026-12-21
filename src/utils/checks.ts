import { IHttpRequest } from "../types/http";

export const CHECK_OPS = ["==", "!=", "<", "<=", ">", ">=", "contains", "exists", "!exists"];
export const CHECK_TARGETS = ["status", "time", "size", "body", "header", "json"];
export const CAPTURE_SOURCES = ["json", "header"];

const NO_VALUE_OPS = ["exists", "!exists"];

export interface CheckFields {
  target: string;
  name: string;
  op: string;
  value: string;
}

export interface CaptureFields {
  name: string;
  source: string;
  path: string;
}

const directiveBody = (line: string, key: string) => {
  const text = line.trim().replace(/^#\s*/, "");
  return text.startsWith(`${key}:`) ? text.slice(key.length + 1).trim() : text;
};

const splitTarget = (text: string): [string, string] | null => {
  const dot = text.indexOf(".");
  const kind = dot === -1 ? text : text.slice(0, dot);
  if (!CHECK_TARGETS.includes(kind)) return null;
  const hasName = kind === "header" || kind === "json";
  if (hasName !== (dot !== -1)) return null;
  return [kind, hasName ? text.slice(dot + 1) : ""];
};

export function parseCheckLine(line: string): CheckFields | null {
  const spec = directiveBody(line, "expect");
  const [targetText, rest = ""] = spec.split(/\s+(.*)/s);
  const [op, value = ""] = rest.trim().split(/\s+(.*)/s);
  const target = splitTarget(targetText);
  if (!target || !CHECK_OPS.includes(op)) return null;
  return { target: target[0], name: target[1], op, value: value.trim() };
}

export function formatCheckLine({ target, name, op, value }: CheckFields) {
  const subject = name || target === "header" || target === "json" ? `${target}.${name}` : target;
  const tail = NO_VALUE_OPS.includes(op) || value === "" ? "" : ` ${value}`;
  return `# expect: ${subject} ${op}${tail}`;
}

export function checkProblem({ target, name, op, value }: CheckFields) {
  if ((target === "header" || target === "json") && !name.trim()) return `${target} needs a name`;
  if (!NO_VALUE_OPS.includes(op) && !value.trim()) return `"${op}" needs a value`;
  return null;
}

export function parseCaptureLine(line: string): CaptureFields | null {
  const spec = directiveBody(line, "capture");
  const eq = spec.indexOf("=");
  if (eq === -1) return null;
  const source = splitTarget(spec.slice(eq + 1).trim());
  if (!source || !CAPTURE_SOURCES.includes(source[0])) return null;
  return { name: spec.slice(0, eq).trim(), source: source[0], path: source[1] };
}

export function formatCaptureLine({ name, source, path }: CaptureFields) {
  return `# capture: ${name} = ${source}.${path}`;
}

export function captureProblem({ name, path, source }: CaptureFields) {
  if (!/^[\p{L}\p{N}_.-]+$/u.test(name)) return "name may use letters, digits, _ - .";
  if (!path.trim()) return `${source} needs a ${source === "json" ? "path" : "name"}`;
  return null;
}

const isDirective = (line: string, key: string) =>
  line.trim().replace(/^#\s*/, "").startsWith(`${key}:`) && line.trim().startsWith("#");

export function directiveLines(request: IHttpRequest) {
  const fromComments = (key: string) => (request.comments ?? []).filter(c => isDirective(c, key));
  return {
    checks: [...request.checks.map(c => c.raw), ...fromComments("expect")],
    captures: [...request.captures.map(c => c.raw), ...fromComments("capture")]
  };
}

export function withDirectives(
  request: IHttpRequest,
  checks: string[],
  captures: string[]
): IHttpRequest {
  return {
    ...request,
    comments: (request.comments ?? []).filter(
      c => !isDirective(c, "expect") && !isDirective(c, "capture")
    ),
    checks: checks.map(raw => ({ raw })),
    captures: captures.map(raw => ({ raw }))
  };
}
