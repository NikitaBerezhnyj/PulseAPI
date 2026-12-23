use super::models::HttpRequest;
use std::time::Duration;

fn quote(s: &str) -> String {
    format!("'{}'", s.replace('\'', "'\\''"))
}

pub fn to_curl(req: &HttpRequest) -> String {
    let implicit = if req.body.is_some() { "POST" } else { "GET" };
    let mut parts = vec!["curl".to_string()];
    if !req.method.eq_ignore_ascii_case(implicit) {
        parts.push(format!("-X {}", quote(&req.method)));
    }
    parts.push(quote(&req.url));
    for (k, v) in &req.headers {
        parts.push(format!("-H {}", quote(&format!("{k}: {v}"))));
    }
    if let Some(body) = &req.body {
        parts.push(format!("-d {}", quote(body)));
    }
    if req.follow_redirects {
        parts.push("-L".to_string());
    }
    if let Some(t) = req.timeout {
        parts.push(format!("-m {}", t.as_secs_f64()));
    }
    parts.join(" ")
}

fn tokenize(input: &str) -> Result<Vec<String>, String> {
    let mut tokens = Vec::new();
    let mut cur = String::new();
    let mut started = false;
    let mut chars = input.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            c if c.is_whitespace() => {
                if started {
                    tokens.push(std::mem::take(&mut cur));
                    started = false;
                }
            }
            '\\' => match chars.next() {
                Some('\n') | None => {}
                Some('\r') if chars.peek() == Some(&'\n') => {
                    chars.next();
                }
                Some(n) => {
                    cur.push(n);
                    started = true;
                }
            },
            '\'' => {
                started = true;
                loop {
                    match chars.next() {
                        Some('\'') => break,
                        Some(n) => cur.push(n),
                        None => return Err("Unterminated single quote".into()),
                    }
                }
            }
            '"' => {
                started = true;
                loop {
                    match chars.next() {
                        Some('"') => break,
                        Some('\\') => match chars.next() {
                            Some(n @ ('"' | '\\' | '$' | '`')) => cur.push(n),
                            Some('\n') => {}
                            Some(n) => {
                                cur.push('\\');
                                cur.push(n);
                            }
                            None => return Err("Unterminated double quote".into()),
                        },
                        Some(n) => cur.push(n),
                        None => return Err("Unterminated double quote".into()),
                    }
                }
            }
            c => {
                cur.push(c);
                started = true;
            }
        }
    }
    if started {
        tokens.push(cur);
    }
    Ok(tokens)
}

fn base64(input: &[u8]) -> String {
    const T: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for chunk in input.chunks(3) {
        let n = chunk
            .iter()
            .enumerate()
            .fold(0u32, |a, (i, b)| a | (*b as u32) << (16 - 8 * i));
        for i in 0..4 {
            if i <= chunk.len() {
                out.push(T[(n >> (18 - 6 * i) & 63) as usize] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

pub fn from_curl(command: &str) -> Result<HttpRequest, String> {
    let mut tokens = tokenize(command)?.into_iter().peekable();
    if tokens.peek().map(|t| t == "curl") == Some(true) {
        tokens.next();
    }

    let mut req = HttpRequest {
        timeout: None,
        follow_redirects: false,
        ..Default::default()
    };
    let mut method = None;
    let mut url = None;
    let mut data: Vec<String> = Vec::new();

    while let Some(tok) = tokens.next() {
        if !tok.starts_with('-') || tok == "-" {
            url.get_or_insert(tok);
            continue;
        }
        let (flag, inline) = if tok.starts_with("--") {
            match tok.split_once('=') {
                Some((f, v)) => (f.to_string(), Some(v.to_string())),
                None => (tok, None),
            }
        } else {
            let (f, v) = tok.split_at(2);
            (f.to_string(), (!v.is_empty()).then(|| v.to_string()))
        };
        let takes_value = matches!(
            flag.as_str(),
            "-X" | "--request"
                | "-H"
                | "--header"
                | "-d"
                | "--data"
                | "--data-raw"
                | "--data-binary"
                | "--data-ascii"
                | "-u"
                | "--user"
                | "-m"
                | "--max-time"
                | "--url"
        );
        let value = if takes_value {
            Some(
                inline
                    .or_else(|| tokens.next())
                    .ok_or_else(|| format!("Missing value for {flag}"))?,
            )
        } else {
            None
        };
        match (flag.as_str(), value) {
            ("-X" | "--request", Some(v)) => method = Some(v.to_uppercase()),
            ("-H" | "--header", Some(v)) => {
                let (k, val) = v
                    .split_once(':')
                    .ok_or_else(|| format!("Invalid header: {v}"))?;
                req.headers
                    .insert(k.trim().to_string(), val.trim().to_string());
            }
            ("-d" | "--data" | "--data-raw" | "--data-binary" | "--data-ascii", Some(v)) => {
                data.push(v)
            }
            ("-u" | "--user", Some(v)) => {
                req.headers.insert(
                    "Authorization".into(),
                    format!("Basic {}", base64(v.as_bytes())),
                );
            }
            ("-m" | "--max-time", Some(v)) => {
                let secs: f64 = v.parse().map_err(|_| format!("Invalid timeout: {v}"))?;
                req.timeout = Some(Duration::from_secs_f64(secs));
            }
            ("--url", Some(v)) => url = Some(v),
            ("-L" | "--location", _) => req.follow_redirects = true,
            (
                "--compressed" | "-s" | "--silent" | "-S" | "--show-error" | "-k" | "--insecure"
                | "-v" | "--verbose",
                _,
            ) => {}
            (f, _) => return Err(format!("Unsupported option: {f}")),
        }
    }

    req.url = url.ok_or("No URL found")?;
    if !data.is_empty() {
        req.body = Some(data.join("&"));
    }
    req.method = method.unwrap_or_else(|| if req.body.is_some() { "POST" } else { "GET" }.into());
    Ok(req)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exports_basic_get() {
        let mut r = HttpRequest::new("GET", "https://x.io/a?b=1&c=2");
        r.timeout = None;
        r.follow_redirects = false;
        assert_eq!(to_curl(&r), "curl 'https://x.io/a?b=1&c=2'");
    }

    #[test]
    fn exports_quotes_and_flags() {
        let mut r = HttpRequest::new("PUT", "https://x.io");
        r.headers.insert("A".into(), "b".into());
        r.body = Some("it's".into());
        assert_eq!(
            to_curl(&r),
            "curl -X 'PUT' 'https://x.io' -H 'A: b' -d 'it'\\''s' -L -m 30"
        );
    }

    #[test]
    fn round_trips() {
        let mut r = HttpRequest::new("DELETE", "https://x.io/p");
        r.headers
            .insert("Content-Type".into(), "application/json".into());
        r.headers.insert("X-Q".into(), "a'b\"c".into());
        r.body = Some("{\"a\": \"it's\"}\nline2".into());
        r.follow_redirects = false;
        r.timeout = Some(Duration::from_secs(5));
        let back = from_curl(&to_curl(&r)).unwrap();
        assert_eq!(back.method, "DELETE");
        assert_eq!(back.url, r.url);
        assert_eq!(back.headers, r.headers);
        assert_eq!(back.body, r.body);
        assert_eq!(back.timeout, r.timeout);
        assert!(!back.follow_redirects);

        let mut g = HttpRequest::new("POST", "https://x.io");
        g.body = Some("x".into());
        g.timeout = None;
        let back = from_curl(&to_curl(&g)).unwrap();
        assert_eq!(back.method, "POST");
        assert_eq!(back.timeout, None);
        assert!(back.follow_redirects);
    }

    #[test]
    fn imports_continuations_and_quotes() {
        let cmd = "curl -s --compressed -k \\\n  -X post 'https://x.io/a' \\\n  -H \"Accept: application/json\" \\\n  --header 'X-A:  1' \\\n  --data-raw \"{\\\"a\\\":1}\" -L";
        let r = from_curl(cmd).unwrap();
        assert_eq!(r.method, "POST");
        assert_eq!(r.url, "https://x.io/a");
        assert_eq!(r.headers["Accept"], "application/json");
        assert_eq!(r.headers["X-A"], "1");
        assert_eq!(r.body.as_deref(), Some("{\"a\":1}"));
        assert!(r.follow_redirects);
    }

    #[test]
    fn data_implies_post_and_joins() {
        let r = from_curl("curl https://x.io -d a=1 -d b=2").unwrap();
        assert_eq!(r.method, "POST");
        assert_eq!(r.body.as_deref(), Some("a=1&b=2"));
        let r = from_curl("curl -X GET https://x.io -d a=1").unwrap();
        assert_eq!(r.method, "GET");
    }

    #[test]
    fn basic_auth_header() {
        let r = from_curl("curl -u user:pass https://x.io").unwrap();
        assert_eq!(r.headers["Authorization"], "Basic dXNlcjpwYXNz");
        let r = from_curl("curl -u ab:c https://x.io").unwrap();
        assert_eq!(r.headers["Authorization"], "Basic YWI6Yw==");
    }

    #[test]
    fn attached_and_equals_values() {
        let r = from_curl("curl -XPATCH --max-time=2 https://x.io").unwrap();
        assert_eq!(r.method, "PATCH");
        assert_eq!(r.timeout, Some(Duration::from_secs(2)));
    }

    #[test]
    fn errors() {
        assert!(from_curl("curl -H 'a: b'").is_err());
        assert!(from_curl("curl 'https://x.io").is_err());
        assert!(from_curl("curl --weird https://x.io").is_err());
    }
}
