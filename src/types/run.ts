import type { IHttpResponse } from "./http";

export interface ICheckResult {
  passed: boolean;
  actual: string | null;
  message: string;
}

export interface IRunReport {
  response: IHttpResponse | null;
  error: string | null;
  checks: ICheckResult[];
  captured: [string, string][];
  unresolved: string[];
}
