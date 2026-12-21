export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE" | "OPTIONS" | "HEAD";

export interface IHttpRequest {
  id: string;
  name: string;
  comments?: string[];
  request: {
    method: HttpMethod;
    url: string;
    headers?: Record<string, string>;
    body?: string;
    timeout: {
      secs: number;
      nanos: number;
    };
    follow_redirects: boolean;
  };
}

export interface IHttpResponse {
  status: number;
  headers: [string, string][];
  body: string;
  is_binary: boolean;
  time_ms: number;
  size: number;
}
