use clap::Parser;

#[derive(Parser, Debug)]
#[command(name = "pulse-api")]
#[command(disable_help_flag = true)]
pub struct NativeCli {
    pub method: String,

    pub url: String,

    #[arg(short = 'H', long = "header")]
    pub headers: Vec<String>,

    #[arg(short = 'd', long = "data")]
    pub body: Option<String>,

    #[arg(short = 'b', long = "body-only")]
    pub body_only: bool,

    #[arg(short = 'p', long = "pretty")]
    pub pretty: bool,

    #[arg(short = 'i', long = "include-headers")]
    pub include_headers: bool,

    #[arg(long = "timeout", default_value = "30")]
    pub timeout: u64,

    #[arg(long = "no-redirects")]
    pub no_redirects: bool,
}

#[derive(Parser, Debug)]
#[command(name = "pulse-api")]
#[command(disable_help_flag = true)]
pub struct CurlCli {
    pub url: String,

    #[arg(short = 'X', long = "request", default_value = "GET")]
    pub method: String,

    #[arg(short = 'H', long = "header")]
    pub headers: Vec<String>,

    #[arg(short = 'd', long = "data")]
    pub body: Option<String>,

    #[arg(short = 'b', long = "body-only")]
    pub body_only: bool,

    #[arg(short = 'p', long = "pretty")]
    pub pretty: bool,

    #[arg(short = 'i', long = "include-headers")]
    pub include_headers: bool,

    #[arg(long = "timeout", default_value = "30")]
    pub timeout: u64,

    #[arg(long = "no-redirects")]
    pub no_redirects: bool,
}

#[derive(Parser, Debug)]
#[command(name = "pulse-api load-test")]
pub struct LoadTestCli {
    pub method: String,

    pub url: String,

    #[arg(short = 'H', long = "header")]
    pub headers: Vec<String>,

    #[arg(short = 'd', long = "data")]
    pub body: Option<String>,

    #[arg(short = 'n', long = "requests", default_value = "100")]
    pub requests: usize,

    #[arg(short = 't', long = "duration")]
    pub duration: Option<u64>,

    #[arg(short = 'c', long = "concurrent", default_value = "1")]
    pub concurrent: usize,

    #[arg(long = "timeout", default_value = "30")]
    pub timeout: u64,

    #[arg(long = "no-redirects")]
    pub no_redirects: bool,
}

#[derive(Parser, Debug)]
#[command(name = "pulseapi run")]
pub struct RunCli {
    pub file: String,

    #[arg(long = "name", conflicts_with = "index")]
    pub name: Option<String>,

    #[arg(long = "index")]
    pub index: Option<usize>,

    #[arg(long = "env")]
    pub env: Option<String>,

    #[arg(long = "var")]
    pub vars: Vec<String>,

    #[arg(long = "fail-fast")]
    pub fail_fast: bool,
}

pub struct RequestArgs {
    pub method: String,
    pub url: String,
    pub headers: Vec<String>,
    pub body: Option<String>,
    pub body_only: bool,
    pub pretty: bool,
    pub include_headers: bool,
    pub timeout: u64,
    pub follow_redirects: bool,
}

const HTTP_METHODS: &[&str] = &[
    "GET", "POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS", "TRACE",
];

const SUBCOMMANDS: &[&str] = &["run", "list", "load-test"];

pub fn is_cli_invocation(args: &[String]) -> bool {
    let Some(first) = args.first() else {
        return false;
    };
    SUBCOMMANDS.contains(&first.as_str())
        || HTTP_METHODS.contains(&first.to_uppercase().as_str())
        || first.starts_with("http://")
        || first.starts_with("https://")
        || first == "--help"
        || first == "-h"
}

pub enum CliMode {
    Request(RequestArgs),
    LoadTest(LoadTestCli),
    List(String),
    Run(RunCli),
    Help,
}

pub fn detect_and_parse(args: Vec<String>) -> CliMode {
    if args.is_empty() {
        return CliMode::Help;
    }

    if args.iter().any(|a| a == "--help" || a == "-h") {
        return CliMode::Help;
    }

    if args[0] == "list" {
        if args.len() != 2 {
            eprintln!("Usage: pulseapi list <file.http>");
            std::process::exit(1);
        }
        return CliMode::List(args[1].clone());
    }

    if args[0] == "run" {
        let mut argv = vec!["pulseapi run".to_string()];
        argv.extend_from_slice(&args[1..]);
        match RunCli::try_parse_from(&argv) {
            Ok(cli) => return CliMode::Run(cli),
            Err(e) => {
                eprintln!("{}", e);
                std::process::exit(1);
            }
        }
    }

    if args[0] == "load-test" {
        let mut argv = vec!["pulse-api load-test".to_string()];
        argv.extend_from_slice(&args[1..]);
        match LoadTestCli::try_parse_from(&argv) {
            Ok(cli) => return CliMode::LoadTest(cli),
            Err(e) => {
                eprintln!("{}", e);
                std::process::exit(1);
            }
        }
    }

    let first_upper = args[0].to_uppercase();
    if HTTP_METHODS.contains(&first_upper.as_str()) {
        let mut argv = vec!["pulse-api".to_string()];

        argv.push(first_upper);
        argv.extend_from_slice(&args[1..]);
        match NativeCli::try_parse_from(&argv) {
            Ok(cli) => {
                return CliMode::Request(RequestArgs {
                    method: cli.method,
                    url: cli.url,
                    headers: cli.headers,
                    body: cli.body,
                    body_only: cli.body_only,
                    pretty: cli.pretty,
                    include_headers: cli.include_headers,
                    timeout: cli.timeout,
                    follow_redirects: !cli.no_redirects,
                })
            }
            Err(e) => {
                eprintln!("{}", e);
                std::process::exit(1);
            }
        }
    }

    let mut argv = vec!["pulse-api".to_string()];
    argv.extend_from_slice(&args);
    match CurlCli::try_parse_from(&argv) {
        Ok(cli) => CliMode::Request(RequestArgs {
            method: cli.method.to_uppercase(),
            url: cli.url,
            headers: cli.headers,
            body: cli.body,
            body_only: cli.body_only,
            pretty: cli.pretty,
            include_headers: cli.include_headers,
            timeout: cli.timeout,
            follow_redirects: !cli.no_redirects,
        }),
        Err(e) => {
            eprintln!("{}", e);
            std::process::exit(1);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(args: &[&str]) -> CliMode {
        detect_and_parse(args.iter().map(|a| a.to_string()).collect())
    }

    #[test]
    fn list_takes_a_file() {
        match parse(&["list", "x.http"]) {
            CliMode::List(path) => assert_eq!(path, "x.http"),
            _ => panic!("expected List"),
        }
    }

    #[test]
    fn run_parses_options() {
        match parse(&[
            "run",
            "a.http",
            "--name",
            "x",
            "--env",
            "dev",
            "--var",
            "a=1",
            "--var",
            "b=2",
            "--fail-fast",
        ]) {
            CliMode::Run(r) => {
                assert_eq!(r.file, "a.http");
                assert_eq!(r.name.as_deref(), Some("x"));
                assert_eq!(r.env.as_deref(), Some("dev"));
                assert_eq!(r.vars, ["a=1", "b=2"]);
                assert!(r.fail_fast);
            }
            _ => panic!("expected Run"),
        }
    }

    #[test]
    fn method_form_still_detected() {
        match parse(&["post", "http://a/b", "-d", "x"]) {
            CliMode::Request(r) => {
                assert_eq!(r.method, "POST");
                assert_eq!(r.url, "http://a/b");
                assert_eq!(r.body.as_deref(), Some("x"));
            }
            _ => panic!("expected Request"),
        }
    }

    #[test]
    fn curl_form_still_detected() {
        match parse(&["http://a/b", "-X", "put"]) {
            CliMode::Request(r) => assert_eq!(r.method, "PUT"),
            _ => panic!("expected Request"),
        }
    }

    #[test]
    fn load_test_still_detected() {
        assert!(matches!(
            parse(&["load-test", "GET", "http://a", "-n", "5"]),
            CliMode::LoadTest(_)
        ));
    }

    #[test]
    fn cli_invocation_decision() {
        let yes =
            |a: &[&str]| is_cli_invocation(&a.iter().map(|s| s.to_string()).collect::<Vec<_>>());
        for a in [
            &["run", "a.http"][..],
            &["list", "a.http"],
            &["load-test", "GET", "http://x"],
            &["get", "http://x"],
            &["POST", "http://x"],
            &["http://x"],
            &["https://x", "-X", "POST"],
            &["--help"],
            &["-h"],
        ] {
            assert!(yes(a), "{a:?}");
        }
        for a in [
            &[][..],
            &["C:\\work\\api.http"],
            &["api.http"],
            &["--other"],
            &["ftp://x"],
        ] {
            assert!(!yes(a), "{a:?}");
        }
    }

    #[test]
    fn help_detected() {
        assert!(matches!(parse(&[]), CliMode::Help));
        assert!(matches!(parse(&["list", "-h"]), CliMode::Help));
    }
}
