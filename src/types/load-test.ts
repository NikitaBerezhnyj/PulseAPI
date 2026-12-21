export interface IDuration {
  secs: number;
  nanos: number;
}

export interface ILoadTestProgressRaw {
  completed: number;
  successful: number;
  failed: number;
  elapsed_ms: number;
  total_requests: number;
}

export interface ILoadTestResultRaw {
  total_requests: number;
  successful: number;
  failed: number;
  total_duration: IDuration;
  avg_response_time: IDuration;
  min_response_time: IDuration;
  max_response_time: IDuration;
  p50_response_time: IDuration;
  p95_response_time: IDuration;
  p99_response_time: IDuration;
  requests_per_second: number;
  errors: string[];
  status_codes: Record<number, number>;
  cancelled: boolean;
}

export interface ILoadTestProgress {
  completed: number;
  successful: number;
  failed: number;
  elapsedMs: number;
  totalRequests: number;
}

export interface ILoadTestResult {
  totalRequests: number;
  successful: number;
  failed: number;
  totalDurationMs: number;
  avgResponseTimeMs: number;
  minResponseTimeMs: number;
  maxResponseTimeMs: number;
  p50ResponseTimeMs: number;
  p95ResponseTimeMs: number;
  p99ResponseTimeMs: number;
  requestsPerSecond: number;
  errors: string[];
  statusCodes: Record<number, number>;
  cancelled: boolean;
}
