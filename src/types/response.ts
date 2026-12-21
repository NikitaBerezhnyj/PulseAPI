import { IHttpResponse } from "./http";
import { ILoadTestResult } from "./load-test";
import type { IRunReport } from "./run";

export type ResponseData =
  | { type: "http"; data: IHttpResponse; report?: IRunReport }
  | { type: "load-test"; data: ILoadTestResult; progress?: number; running?: boolean }
  | { type: "error"; message: string }
  | null;
