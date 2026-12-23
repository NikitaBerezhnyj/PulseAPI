use crate::cli::commands::RunCli;
use crate::domain::executor::build_client;
use crate::domain::runner::{run_request, RunReport};
use crate::parser::env;
use crate::parser::http_file::{HttpFile, NamedRequest};
use crate::parser::variables::VariableScope;
use indexmap::IndexMap;
use std::path::Path;

pub fn run_file(args: &RunCli) -> i32 {
    let path = Path::new(&args.file);
    let content = match std::fs::read_to_string(path) {
        Ok(c) => c,
        Err(e) => {
            eprintln!("Error: cannot read {}: {}", args.file, e);
            return 1;
        }
    };
    let file = HttpFile::parse(&content);
    let all: Vec<&NamedRequest> = file.groups.iter().flat_map(|g| &g.requests).collect();
    let selected = match select(&all, args) {
        Ok(s) => s,
        Err(e) => {
            eprintln!("Error: {e}");
            return 1;
        }
    };

    let mut cli_vars = IndexMap::new();
    for pair in &args.vars {
        match pair.split_once('=') {
            Some((k, v)) if !k.trim().is_empty() => {
                cli_vars.insert(k.trim().to_string(), v.to_string());
            }
            _ => {
                eprintln!("Error: --var expects key=value, got '{pair}'");
                return 1;
            }
        }
    }
    let mut scope = VariableScope {
        file: file.variables.clone(),
        env: env::load(path, args.env.as_deref()),
        cli: cli_vars,
        runtime: IndexMap::new(),
    };
    let base_dir = path.parent().unwrap_or(Path::new("."));

    let mut failed = 0;
    for (n, named) in selected.iter().enumerate() {
        let report = match build_client(&named.request) {
            Ok(client) => run_request(named, &mut scope, &client, base_dir),
            Err(e) => RunReport {
                response: None,
                error: Some(e.to_string()),
                checks: Vec::new(),
                captured: Vec::new(),
                unresolved: Vec::new(),
            },
        };
        let (passed, text) = format_report(named, &report);
        print!("{text}");
        if !passed {
            failed += 1;
            if args.fail_fast {
                println!(
                    "Stopped after first failure ({} of {} run)",
                    n + 1,
                    selected.len()
                );
                break;
            }
        }
    }
    println!("{} of {} requests failed", failed, selected.len());
    if failed > 0 {
        1
    } else {
        0
    }
}

fn select<'a>(all: &[&'a NamedRequest], args: &RunCli) -> Result<Vec<&'a NamedRequest>, String> {
    if let Some(i) = args.index {
        return all
            .get(i)
            .map(|r| vec![*r])
            .ok_or_else(|| format!("no request with index {i} (file has {})", all.len()));
    }
    let Some(text) = &args.name else {
        return Ok(all.to_vec());
    };
    let needle = text.to_lowercase();
    let found: Vec<(usize, &&NamedRequest)> = all
        .iter()
        .enumerate()
        .filter(|(_, r)| r.name.to_lowercase().contains(&needle))
        .collect();
    match found.as_slice() {
        [(_, r)] => Ok(vec![**r]),
        [] => Err(format!("no request name contains '{text}'")),
        many => {
            let list: Vec<String> = many
                .iter()
                .map(|(i, r)| format!("  [{i}] {}", r.name))
                .collect();
            Err(format!(
                "'{text}' matches {} requests:\n{}",
                many.len(),
                list.join("\n")
            ))
        }
    }
}

fn format_report(named: &NamedRequest, report: &RunReport) -> (bool, String) {
    let method = &named.request.method;
    let mut details = String::new();
    let passed;
    let (status, time) = match &report.response {
        Some(r) => (r.status.to_string(), format!("{}ms", r.time_ms)),
        None => ("-".to_string(), "-".to_string()),
    };
    if let Some(e) = &report.error {
        passed = false;
        details.push_str(&format!("  error: {e}\n"));
    } else if !report.unresolved.is_empty() {
        passed = false;
        details.push_str(&format!(
            "  error: unresolved variables: {}\n",
            report.unresolved.join(", ")
        ));
    } else {
        for (check, result) in named.checks.iter().zip(&report.checks) {
            if !result.passed {
                details.push_str(&format!(
                    "  expected: {}\n  actual:   {}\n",
                    check
                        .raw
                        .trim_start_matches('#')
                        .trim()
                        .trim_start_matches("expect:")
                        .trim(),
                    result.actual.as_deref().unwrap_or("(missing)")
                ));
            }
        }
        let status_ok = report.response.as_ref().is_some_and(|r| r.status < 400);
        passed = if named.checks.is_empty() {
            status_ok
        } else {
            details.is_empty()
        };
    }
    let verdict = if passed { "PASS" } else { "FAIL" };
    (
        passed,
        format!(
            "{verdict}  {method} {}  {status}  {time}\n{details}",
            named.name
        ),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    fn serve(connections: usize) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        std::thread::spawn(move || {
            for _ in 0..connections {
                let Ok((mut stream, _)) = listener.accept() else {
                    return;
                };
                let mut buf = [0u8; 2048];
                let _ = stream.read(&mut buf);
                let body = r#"{"ok":true}"#;
                let _ = write!(
                    stream,
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
            }
        });
        format!("http://{addr}")
    }

    fn write_file(name: &str, content: &str) -> String {
        let dir = std::env::temp_dir().join(format!("pulseapi-cli-{}-{name}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let path = dir.join("api.http");
        std::fs::write(&path, content).unwrap();
        path.to_string_lossy().into_owned()
    }

    fn args(file: &str) -> RunCli {
        RunCli {
            file: file.into(),
            name: None,
            index: None,
            env: None,
            vars: vec![],
            fail_fast: false,
        }
    }

    const FILE: &str = "### Good\n# expect: status == 200\nGET {{host}}/a\n\n### Bad\n# expect: status == 201\nGET {{host}}/b\n";

    #[test]
    fn passing_check_exits_zero() {
        let host = serve(1);
        let file = write_file("pass", FILE);
        let mut a = args(&file);
        a.name = Some("good".into());
        a.vars = vec![format!("host={host}")];
        assert_eq!(run_file(&a), 0);
    }

    #[test]
    fn failing_check_exits_one() {
        let host = serve(2);
        let file = write_file("fail", FILE);
        let mut a = args(&file);
        a.vars = vec![format!("host={host}")];
        assert_eq!(run_file(&a), 1);
    }

    #[test]
    fn unresolved_variable_fails_the_request() {
        let file = write_file("unresolved", FILE);
        let mut a = args(&file);
        a.index = Some(0);
        assert_eq!(run_file(&a), 1);
    }

    #[test]
    fn name_must_match_exactly_one_request() {
        let file = write_file(
            "name",
            "### Get user\nGET http://x/a\n\n### Get users\nGET http://x/b\n",
        );
        let mut a = args(&file);
        a.name = Some("get".into());
        assert_eq!(run_file(&a), 1);
        let all = HttpFile::parse(&std::fs::read_to_string(&file).unwrap());
        let reqs: Vec<&NamedRequest> = all.groups.iter().flat_map(|g| &g.requests).collect();
        let err = select(&reqs, &a).unwrap_err();
        assert!(err.contains("[0] Get user") && err.contains("[1] Get users"));
    }
}
