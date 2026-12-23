use super::models::{HttpRequest, HttpResponse};
use std::time::Instant;

#[derive(Debug)]
pub enum ExecuteError {
    InvalidMethod(String),
    InvalidUrl(String),
    NetworkError(String),
    Timeout,
    Unknown(String),
}

impl std::fmt::Display for ExecuteError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidMethod(m) => write!(f, "Invalid HTTP method: {}", m),
            Self::InvalidUrl(u) => write!(f, "Invalid URL: {}", u),
            Self::NetworkError(e) => write!(f, "Network error: {}", e),
            Self::Timeout => write!(f, "Request timeout"),
            Self::Unknown(e) => write!(f, "Unknown error: {}", e),
        }
    }
}

impl From<ExecuteError> for String {
    fn from(err: ExecuteError) -> Self {
        err.to_string()
    }
}

pub fn build_client(req: &HttpRequest) -> Result<reqwest::blocking::Client, ExecuteError> {
    reqwest::blocking::Client::builder()
        .redirect(if req.follow_redirects {
            reqwest::redirect::Policy::limited(10)
        } else {
            reqwest::redirect::Policy::none()
        })
        .build()
        .map_err(|e| ExecuteError::NetworkError(e.to_string()))
}

pub fn execute(req: HttpRequest) -> Result<HttpResponse, ExecuteError> {
    let client = build_client(&req)?;
    execute_with_client(&client, req)
}

pub fn execute_with_client(
    client: &reqwest::blocking::Client,
    req: HttpRequest,
) -> Result<HttpResponse, ExecuteError> {
    if !req.url.starts_with("http://") && !req.url.starts_with("https://") {
        return Err(ExecuteError::InvalidUrl(
            "URL must start with http:// or https://".to_string(),
        ));
    }

    let start = Instant::now();

    let method = req
        .method
        .parse::<reqwest::Method>()
        .map_err(|_| ExecuteError::InvalidMethod(req.method.clone()))?;

    let mut request = client.request(method, &req.url);

    for (key, value) in req.headers {
        request = request.header(key, value);
    }

    if let Some(body) = req.body {
        request = request.body(body);
    }

    if let Some(timeout) = req.timeout {
        request = request.timeout(timeout);
    }

    let response = request.send().map_err(|e| {
        if e.is_timeout() {
            ExecuteError::Timeout
        } else if e.is_connect() {
            ExecuteError::NetworkError(format!("Connection failed: {}", e))
        } else if e.is_request() {
            ExecuteError::InvalidUrl(req.url.clone())
        } else {
            ExecuteError::Unknown(e.to_string())
        }
    })?;

    let status = response.status().as_u16();
    let headers = response
        .headers()
        .iter()
        .map(|(k, v)| {
            (
                k.to_string(),
                String::from_utf8_lossy(v.as_bytes()).into_owned(),
            )
        })
        .collect();

    let bytes = response
        .bytes()
        .map_err(|e| ExecuteError::NetworkError(e.to_string()))?;
    let duration = start.elapsed();

    Ok(HttpResponse::new(status, headers, &bytes, duration))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    fn serve(raw: &'static [u8]) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/", listener.local_addr().unwrap());
        std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut buf = [0u8; 1024];
            let _ = stream.read(&mut buf);
            stream.write_all(raw).unwrap();
        });
        url
    }

    #[test]
    fn keeps_duplicate_headers_in_order() {
        let url = serve(
            b"HTTP/1.1 200 OK\r\nSet-Cookie: a=1\r\nSet-Cookie: b=2\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok",
        );
        let res = execute(HttpRequest::new("GET", url)).unwrap();
        let cookies: Vec<_> = res
            .headers
            .iter()
            .filter(|(k, _)| k == "set-cookie")
            .map(|(_, v)| v.as_str())
            .collect();
        assert_eq!(cookies, ["a=1", "b=2"]);
        assert_eq!(res.body, "ok");
        assert_eq!(res.size, 2);
        assert!(!res.is_binary);
    }

    #[test]
    fn flags_non_utf8_body_as_binary() {
        let url =
            serve(b"HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\n\xff\xfe");
        let res = execute(HttpRequest::new("GET", url)).unwrap();
        assert!(res.is_binary);
        assert_eq!(res.size, 2);
    }
}
