use super::checks::{apply_captures, evaluate, CheckResult};
use super::executor::execute_with_client;
use super::models::HttpResponse;
use crate::parser::http_file::NamedRequest;
use crate::parser::variables::VariableScope;
use reqwest::blocking::Client;
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunReport {
    pub response: Option<HttpResponse>,
    pub error: Option<String>,
    pub checks: Vec<CheckResult>,
    pub captured: Vec<(String, String)>,
    pub unresolved: Vec<String>,
}

fn add_unresolved(all: &mut Vec<String>, found: Vec<String>) {
    for name in found {
        if !all.contains(&name) {
            all.push(name);
        }
    }
}

pub fn run_request(
    named: &NamedRequest,
    scope: &mut VariableScope,
    client: &Client,
    base_dir: &Path,
) -> RunReport {
    let mut report = RunReport {
        response: None,
        error: None,
        checks: Vec::new(),
        captured: Vec::new(),
        unresolved: Vec::new(),
    };
    let mut request = named.request.clone();

    let url = scope.resolve(&request.url);
    request.url = url.text;
    add_unresolved(&mut report.unresolved, url.unresolved);
    for value in request.headers.values_mut() {
        let resolved = scope.resolve(value);
        *value = resolved.text;
        add_unresolved(&mut report.unresolved, resolved.unresolved);
    }
    if let Some(body) = request.body.take() {
        let resolved = scope.resolve(&body);
        add_unresolved(&mut report.unresolved, resolved.unresolved);
        request.body = Some(resolved.text);
    }

    if let Some(path) = request
        .body
        .as_deref()
        .and_then(|b| b.trim().strip_prefix("< "))
    {
        let path = base_dir.join(path.trim());
        match std::fs::read(&path) {
            Ok(bytes) => request.body = Some(String::from_utf8_lossy(&bytes).into_owned()),
            Err(e) => {
                report.error = Some(format!("Cannot read body file {}: {}", path.display(), e));
                return report;
            }
        }
    }

    match execute_with_client(client, request) {
        Ok(response) => {
            report.checks = named
                .checks
                .iter()
                .map(|c| evaluate(c, &response))
                .collect();
            report.captured = apply_captures(&named.captures, &response);
            for (name, value) in &report.captured {
                scope.runtime.insert(name.clone(), value.clone());
            }
            report.response = Some(response);
        }
        Err(e) => report.error = Some(e.to_string()),
    }
    report
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::checks::{parse_capture, parse_check};
    use crate::domain::models::HttpRequest;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use uuid::Uuid;

    fn serve(responses: Vec<String>) -> (String, std::sync::mpsc::Receiver<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}", listener.local_addr().unwrap());
        let (tx, rx) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            for body in responses {
                let (mut stream, _) = listener.accept().unwrap();
                let mut buf = [0u8; 4096];
                let n = stream.read(&mut buf).unwrap();
                tx.send(String::from_utf8_lossy(&buf[..n]).into_owned())
                    .unwrap();
                let raw = format!(
                    "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                stream.write_all(raw.as_bytes()).unwrap();
            }
        });
        (url, rx)
    }

    fn named(request: HttpRequest) -> NamedRequest {
        NamedRequest {
            id: Uuid::new_v4(),
            name: "r".into(),
            comments: vec![],
            checks: vec![],
            captures: vec![],
            check_errors: vec![],
            request,
        }
    }

    #[test]
    fn capture_in_first_request_feeds_second() {
        let (url, rx) = serve(vec![r#"{"token":"abc"}"#.into(), "ok".into()]);
        let client = Client::new();
        let mut scope = VariableScope::default();

        let mut first = named(HttpRequest::new("GET", format!("{url}/login")));
        first
            .captures
            .push(parse_capture("token = json.token").unwrap());
        let report = run_request(&first, &mut scope, &client, Path::new("."));
        assert_eq!(report.captured, [("token".to_string(), "abc".to_string())]);
        assert_eq!(scope.runtime.get("token").map(String::as_str), Some("abc"));
        rx.recv().unwrap();

        let mut second = named(HttpRequest::new("GET", format!("{url}/me")));
        second
            .request
            .headers
            .insert("Authorization".into(), "Bearer {{token}}".into());
        let report = run_request(&second, &mut scope, &client, Path::new("."));
        assert!(report.unresolved.is_empty());
        assert!(rx
            .recv()
            .unwrap()
            .to_lowercase()
            .contains("authorization: bearer abc"));
    }

    #[test]
    fn failing_check_is_reported() {
        let (url, _rx) = serve(vec!["ok".into()]);
        let mut req = named(HttpRequest::new("GET", url));
        req.checks.push(parse_check("status == 404").unwrap());
        req.checks.push(parse_check("status == 200").unwrap());
        let report = run_request(
            &req,
            &mut VariableScope::default(),
            &Client::new(),
            Path::new("."),
        );
        assert_eq!(
            report.checks.iter().map(|c| c.passed).collect::<Vec<_>>(),
            [false, true]
        );
    }

    #[test]
    fn unresolved_variable_is_listed() {
        let (url, rx) = serve(vec!["ok".into()]);
        let mut req = named(HttpRequest::new("GET", format!("{url}/{{{{missing}}}}")));
        req.request.headers.insert("X".into(), "{{missing}}".into());
        let report = run_request(
            &req,
            &mut VariableScope::default(),
            &Client::new(),
            Path::new("."),
        );
        assert_eq!(report.unresolved, ["missing"]);
        assert!(rx.recv().unwrap().contains("{{missing}}"));
    }

    #[test]
    fn body_is_read_from_file_next_to_http_file() {
        let dir = std::env::temp_dir().join(format!("pulseapi-runner-{}", Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("payload.json"), r#"{"a":1}"#).unwrap();
        let (url, rx) = serve(vec!["ok".into()]);
        let mut request = HttpRequest::new("POST", url);
        request.body = Some("< ./payload.json".into());
        let report = run_request(
            &named(request),
            &mut VariableScope::default(),
            &Client::new(),
            &dir,
        );
        assert!(report.error.is_none());
        assert!(rx.recv().unwrap().ends_with(r#"{"a":1}"#));

        let mut missing = HttpRequest::new("POST", "http://127.0.0.1:1");
        missing.body = Some("< ./nope.json".into());
        let report = run_request(
            &named(missing),
            &mut VariableScope::default(),
            &Client::new(),
            &dir,
        );
        assert!(report.error.unwrap().contains("nope.json"));
        std::fs::remove_dir_all(dir).ok();
    }
}
