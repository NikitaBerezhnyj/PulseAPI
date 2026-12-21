use crate::cli::commands::{detect_and_parse, CliMode, RequestArgs};
use crate::domain::executor::execute;
use crate::domain::load_test::{run_load_test, LoadTestConfig, LoadTestProgress};
use crate::domain::models::HttpRequest;
use crate::parser::http_file::HttpFile;
use indexmap::IndexMap;
use indicatif::{ProgressBar, ProgressStyle};
use std::sync::atomic::AtomicBool;
use std::sync::Arc;
use std::time::Duration;

pub fn try_run_cli() -> bool {
    let args: Vec<String> = std::env::args().skip(1).collect();
    if !crate::cli::commands::is_cli_invocation(&args) {
        return false;
    }
    crate::attach_parent_console();

    match detect_and_parse(args) {
        CliMode::Request(req_args) => {
            let request = build_request(&req_args);
            run_request(
                request,
                req_args.body_only,
                req_args.pretty,
                req_args.include_headers,
            );
        }
        CliMode::LoadTest(lt) => {
            let req_args = RequestArgs {
                method: lt.method,
                url: lt.url,
                headers: lt.headers,
                body: lt.body,
                timeout: lt.timeout,
                follow_redirects: !lt.no_redirects,
                body_only: false,
                pretty: false,
                include_headers: false,
            };
            let request = build_request(&req_args);
            run_load_test_cmd(request, lt.requests, lt.duration, lt.concurrent);
        }
        CliMode::List(path) => match std::fs::read_to_string(&path) {
            Ok(content) => print!("{}", format_list(&HttpFile::parse(&content))),
            Err(e) => {
                eprintln!("Error: cannot read {}: {}", path, e);
                std::process::exit(1);
            }
        },
        CliMode::Run(run_args) => std::process::exit(crate::cli::run::run_file(&run_args)),
        CliMode::Help => {
            print_help();
        }
    }

    true
}

fn format_list(file: &HttpFile) -> String {
    let mut out = String::new();
    if !file.variables.is_empty() {
        out.push_str("Variables\n");
        for (k, v) in &file.variables {
            out.push_str(&format!("  {} = {}\n", k, v));
        }
    }
    let mut index = 0;
    for group in &file.groups {
        if group.requests.is_empty() {
            continue;
        }
        out.push_str(&format!(
            "\n{}\n",
            group.name.as_deref().unwrap_or("(ungrouped)")
        ));
        for r in &group.requests {
            out.push_str(&format!(
                "  [{}] {}  {} {}\n",
                index, r.name, r.request.method, r.request.url
            ));
            index += 1;
        }
    }
    out
}

fn build_request(args: &RequestArgs) -> HttpRequest {
    let mut headers = IndexMap::new();
    for h in &args.headers {
        match h.split_once(':') {
            Some((k, v)) => {
                headers.insert(k.trim().to_string(), v.trim().to_string());
            }
            None => {
                eprintln!("Warning: skipping malformed header: {}", h);
            }
        }
    }
    HttpRequest {
        method: args.method.clone(),
        url: args.url.clone(),
        headers,
        body: args.body.clone(),
        timeout: Some(Duration::from_secs(args.timeout)),
        follow_redirects: args.follow_redirects,
    }
}

fn run_request(request: HttpRequest, body_only: bool, pretty: bool, include_headers: bool) {
    if !body_only {
        println!("→ {} {}\n", request.method, request.url);
    }

    match execute(request) {
        Ok(res) => {
            if body_only {
                println!("{}", format_body(&res.body, pretty));
                return;
            }

            println!(
                "  {}   {}   {}",
                status_colored(res.status),
                res.formatted_duration(),
                res.formatted_size()
            );

            if include_headers && !res.headers.is_empty() {
                println!("\nHeaders:");
                for (k, v) in &res.headers {
                    println!("  {}: {}", k, v);
                }
            }

            println!("\n{}", format_body(&res.body, pretty));
        }
        Err(e) => {
            eprintln!("Error: {}", e);
            std::process::exit(1);
        }
    }
}

fn run_load_test_cmd(
    request: HttpRequest,
    total_requests: usize,
    duration_secs: Option<u64>,
    concurrent: usize,
) {
    println!("→ {} {}\n", request.method, request.url);
    println!("  Requests : {}", total_requests);
    if let Some(d) = duration_secs {
        println!("  Duration : {}s max", d);
    }
    println!("  Workers  : {}\n", concurrent);

    let config = LoadTestConfig {
        total_requests,
        duration_secs,
        concurrent,
    };

    let pb = ProgressBar::new(total_requests as u64);
    pb.set_style(
        ProgressStyle::with_template(
            "{spinner:.green} [{elapsed_precise}] [{bar:40.cyan/blue}] {pos}/{len} ({per_sec})",
        )
        .unwrap(),
    );

    let pb_clone = pb.clone();
    let result = run_load_test(
        request,
        config,
        Arc::new(AtomicBool::new(false)),
        Some(move |p: LoadTestProgress| {
            pb_clone.set_position(p.completed as u64);
        }),
    );
    pb.finish_and_clear();
    let result = match result {
        Ok(r) => r,
        Err(e) => {
            eprintln!("Error: {}", e);
            std::process::exit(1);
        }
    };

    let success_rate = if result.total_requests > 0 {
        result.successful as f64 / result.total_requests as f64 * 100.0
    } else {
        0.0
    };

    println!("Results");
    println!("  ─────────────────────────────");
    println!("  Total        {}", result.total_requests);
    println!(
        "  Successful   {} ({:.1}%)",
        result.successful, success_rate
    );
    println!("  Failed       {}", result.failed);
    println!("  ─────────────────────────────");
    println!("  Total time   {:.2}s", result.total_duration.as_secs_f64());
    println!("  Req/sec      {:.2}", result.requests_per_second);
    println!("  ─────────────────────────────");
    println!("  Avg          {} ms", result.avg_response_time.as_millis());
    println!("  Min          {} ms", result.min_response_time.as_millis());
    println!("  Max          {} ms", result.max_response_time.as_millis());
    println!("  p50          {} ms", result.p50_response_time.as_millis());
    println!("  p95          {} ms", result.p95_response_time.as_millis());
    println!("  p99          {} ms", result.p99_response_time.as_millis());

    if !result.status_codes.is_empty() {
        println!("\nStatus codes");
        let mut codes: Vec<_> = result.status_codes.iter().collect();
        codes.sort_by_key(|(c, _)| *c);
        for (code, count) in codes {
            println!("  {} → {}", code, count);
        }
    }

    if !result.errors.is_empty() {
        println!("\nErrors (first 5)");
        for (i, err) in result.errors.iter().take(5).enumerate() {
            println!("  {}. {}", i + 1, err);
        }
        if result.errors.len() > 5 {
            println!("  ... and {} more", result.errors.len() - 5);
        }
    }

    if result.failed > 0 {
        std::process::exit(1);
    }
}

fn print_help() {
    println!(
        r#"pulseapi — fast HTTP client

USAGE:
  Native syntax:
    pulseapi <METHOD> <URL> [OPTIONS]

  curl-like syntax:
    pulseapi <URL> [-X METHOD] [OPTIONS]

  List requests of a file:
    pulseapi list <file.http>

  Run the requests of a file (exit code 1 if anything fails):
    pulseapi run <file.http> [--name <text> | --index <n>] [--env <name>] [--var k=v]... [--fail-fast]

  Load test:
    pulseapi load-test <METHOD> <URL> [OPTIONS]

OPTIONS:
  -H, --header <KEY: VALUE>   Add request header (repeatable)
  -d, --data <BODY>           Request body
  -b, --body-only             Print only response body
  -p, --pretty                Pretty-print JSON
  -i, --include-headers       Show response headers
      --timeout <SECS>        Timeout in seconds (default: 30)
      --no-redirects          Disable redirect following
  -h, --help                  Show this help

LOAD TEST OPTIONS:
  -n, --requests <N>          Total requests (default: 100)
  -t, --duration <SECS>       Max duration in seconds
  -c, --concurrent <N>        Concurrent workers (default: 1)

EXAMPLES:
  pulseapi GET https://httpbin.org/get
  pulseapi https://httpbin.org/get
  pulseapi POST https://httpbin.org/post -H "Content-Type: application/json" -d '{{"key":"value"}}' -p
  pulseapi https://httpbin.org/post -X POST -d '{{"key":"value"}}'
  pulseapi load-test GET https://httpbin.org/get -n 500 -c 20 -t 30
"#
    );
}

fn format_body(body: &str, pretty: bool) -> String {
    if pretty && is_json(body) {
        pretty_json(body)
    } else {
        body.to_string()
    }
}

fn is_json(text: &str) -> bool {
    let t = text.trim_start();
    t.starts_with('{') || t.starts_with('[')
}

fn pretty_json(text: &str) -> String {
    match serde_json::from_str::<serde_json::Value>(text) {
        Ok(v) => serde_json::to_string_pretty(&v).unwrap_or_else(|_| text.to_string()),
        Err(_) => text.to_string(),
    }
}

fn status_colored(status: u16) -> String {
    match status {
        200..=299 => format!("\x1b[32m{} {}\x1b[0m", status, status_text(status)),
        300..=399 => format!("\x1b[33m{} {}\x1b[0m", status, status_text(status)),
        400..=599 => format!("\x1b[31m{} {}\x1b[0m", status, status_text(status)),
        _ => format!("{} {}", status, status_text(status)),
    }
}

fn status_text(status: u16) -> &'static str {
    match status {
        200 => "OK",
        201 => "Created",
        204 => "No Content",
        301 => "Moved Permanently",
        302 => "Found",
        304 => "Not Modified",
        400 => "Bad Request",
        401 => "Unauthorized",
        403 => "Forbidden",
        404 => "Not Found",
        405 => "Method Not Allowed",
        409 => "Conflict",
        422 => "Unprocessable Entity",
        429 => "Too Many Requests",
        500 => "Internal Server Error",
        502 => "Bad Gateway",
        503 => "Service Unavailable",
        504 => "Gateway Timeout",
        _ => "",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn list_prints_variables_and_global_indexes() {
        let file = HttpFile::parse(
            "@host = http://x\n\n### ==================================\n### ============= Users =============\n### ==================================\n### A\nGET {{host}}/a\n\n### B\nPOST {{host}}/b\n",
        );
        let out = format_list(&file);
        assert!(out.contains("host = http://x"));
        assert!(out.contains("Users"));
        assert!(out.contains("[0] A  GET {{host}}/a"));
        assert!(out.contains("[1] B  POST {{host}}/b"));
    }
}
