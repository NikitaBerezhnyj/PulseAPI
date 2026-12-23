use super::models::HttpResponse;
use serde::Serialize;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub enum Target {
    Status,
    Time,
    Size,
    Body,
    Header(String),
    Json(String),
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub enum Op {
    Eq,
    Ne,
    Lt,
    Le,
    Gt,
    Ge,
    Contains,
    Exists,
    NotExists,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Check {
    pub target: Target,
    pub op: Op,
    pub value: String,
    pub raw: String,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct CheckResult {
    pub passed: bool,
    pub actual: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Capture {
    pub name: String,
    pub source: Target,
    pub raw: String,
}

pub fn parse_capture(text: &str) -> Result<Capture, String> {
    let raw = text.trim();
    let text = raw.strip_prefix('#').map_or(raw, str::trim);
    let spec = text.strip_prefix("capture:").unwrap_or(text).trim();
    let (name, source) = spec
        .split_once('=')
        .ok_or_else(|| format!("expected 'name = source' in '{spec}'"))?;
    let name = name.trim();
    if name.is_empty()
        || !name
            .chars()
            .all(|c| c.is_alphanumeric() || matches!(c, '_' | '-' | '.'))
    {
        return Err(format!("invalid capture name '{name}'"));
    }
    let source = match parse_target(source.trim())? {
        t @ (Target::Json(_) | Target::Header(_)) => t,
        _ => {
            return Err(format!(
                "capture source must be json.<path> or header.<name>, got '{}'",
                source.trim()
            ))
        }
    };
    Ok(Capture {
        name: name.to_string(),
        source,
        raw: raw.to_string(),
    })
}

pub fn apply_captures(captures: &[Capture], response: &HttpResponse) -> Vec<(String, String)> {
    captures
        .iter()
        .filter_map(|c| {
            let value = actual_value(&c.source, response);
            if value.is_none() {
                eprintln!("warning: capture '{}' found no value", c.name);
            }
            value.map(|v| (c.name.clone(), v))
        })
        .collect()
}

pub fn parse_check(text: &str) -> Result<Check, String> {
    let raw = text.trim();
    let text = raw.strip_prefix('#').map_or(raw, str::trim);
    let spec = text.strip_prefix("expect:").unwrap_or(text).trim();
    let (target, rest) = spec.split_once(char::is_whitespace).unwrap_or((spec, ""));
    let (op, value) = rest
        .trim()
        .split_once(char::is_whitespace)
        .unwrap_or((rest.trim(), ""));

    let target = parse_target(target)?;
    let op = match op {
        "==" => Op::Eq,
        "!=" => Op::Ne,
        "<" => Op::Lt,
        "<=" => Op::Le,
        ">" => Op::Gt,
        ">=" => Op::Ge,
        "contains" => Op::Contains,
        "exists" => Op::Exists,
        "!exists" => Op::NotExists,
        "" => return Err(format!("missing operator in '{spec}'")),
        other => return Err(format!("unknown operator '{other}'")),
    };
    let value = unquote(value.trim());
    let takes_value = !matches!(op, Op::Exists | Op::NotExists);
    if takes_value && value.is_empty() {
        return Err(format!("missing value in '{spec}'"));
    }
    if !takes_value && !value.is_empty() {
        return Err(format!("unexpected value after '{}'", op_name(op)));
    }
    Ok(Check {
        target,
        op,
        value,
        raw: raw.to_string(),
    })
}

fn parse_target(name: &str) -> Result<Target, String> {
    match name {
        "status" => Ok(Target::Status),
        "time" => Ok(Target::Time),
        "size" => Ok(Target::Size),
        "body" => Ok(Target::Body),
        _ => {
            if let Some(h) = name.strip_prefix("header.").filter(|h| !h.is_empty()) {
                Ok(Target::Header(h.to_string()))
            } else if let Some(p) = name.strip_prefix("json.").filter(|p| !p.is_empty()) {
                Ok(Target::Json(p.to_string()))
            } else {
                Err(format!("unknown target '{name}'"))
            }
        }
    }
}

fn unquote(v: &str) -> String {
    for q in ['"', '\''] {
        if v.len() >= 2 && v.starts_with(q) && v.ends_with(q) {
            return v[1..v.len() - 1].to_string();
        }
    }
    v.to_string()
}

fn op_name(op: Op) -> &'static str {
    match op {
        Op::Eq => "==",
        Op::Ne => "!=",
        Op::Lt => "<",
        Op::Le => "<=",
        Op::Gt => ">",
        Op::Ge => ">=",
        Op::Contains => "contains",
        Op::Exists => "exists",
        Op::NotExists => "!exists",
    }
}

pub fn evaluate(check: &Check, response: &HttpResponse) -> CheckResult {
    let actual = actual_value(&check.target, response);
    let (passed, detail) = compare(check, actual.as_deref());
    let message = if passed {
        format!("{} ok", describe(check))
    } else {
        format!("{} failed: {detail}", describe(check))
    };
    CheckResult {
        passed,
        actual,
        message,
    }
}

fn describe(check: &Check) -> String {
    let target = match &check.target {
        Target::Status => "status".to_string(),
        Target::Time => "time".to_string(),
        Target::Size => "size".to_string(),
        Target::Body => "body".to_string(),
        Target::Header(h) => format!("header.{h}"),
        Target::Json(p) => format!("json.{p}"),
    };
    format!("{target} {} {}", op_name(check.op), check.value)
        .trim_end()
        .to_string()
}

fn compare(check: &Check, actual: Option<&str>) -> (bool, String) {
    let Some(actual) = actual else {
        return match check.op {
            Op::NotExists => (true, String::new()),
            _ => (false, "value is missing".to_string()),
        };
    };
    let expected = check.value.as_str();
    let numbers = actual
        .trim()
        .parse::<f64>()
        .ok()
        .zip(expected.parse::<f64>().ok());
    let passed = match check.op {
        Op::Exists => true,
        Op::NotExists => false,
        Op::Contains => actual.contains(expected),
        Op::Eq => numbers.map_or(actual == expected, |(a, e)| a == e),
        Op::Ne => numbers.map_or(actual != expected, |(a, e)| a != e),
        Op::Lt | Op::Le | Op::Gt | Op::Ge => {
            let Some((a, e)) = numbers else {
                return (
                    false,
                    format!("'{actual}' and '{expected}' are not both numbers"),
                );
            };
            match check.op {
                Op::Lt => a < e,
                Op::Le => a <= e,
                Op::Gt => a > e,
                _ => a >= e,
            }
        }
    };
    (passed, format!("actual '{}'", truncate(actual)))
}

fn truncate(text: &str) -> String {
    if text.chars().count() > 80 {
        format!("{}...", text.chars().take(80).collect::<String>())
    } else {
        text.to_string()
    }
}

fn actual_value(target: &Target, response: &HttpResponse) -> Option<String> {
    match target {
        Target::Status => Some(response.status.to_string()),
        Target::Time => Some(response.time_ms.to_string()),
        Target::Size => Some(response.size.to_string()),
        Target::Body => Some(response.body.clone()),
        Target::Header(name) => response
            .headers
            .iter()
            .find(|(k, _)| k.eq_ignore_ascii_case(name))
            .map(|(_, v)| v.clone()),
        Target::Json(path) => {
            let root: serde_json::Value = serde_json::from_str(&response.body).ok()?;
            match json_at(&root, path)? {
                serde_json::Value::String(s) => Some(s.clone()),
                other => Some(other.to_string()),
            }
        }
    }
}

fn json_at<'a>(root: &'a serde_json::Value, path: &str) -> Option<&'a serde_json::Value> {
    let mut current = root;
    for segment in path.split('.') {
        let (key, mut indexes) = match segment.find('[') {
            Some(at) => (&segment[..at], &segment[at..]),
            None => (segment, ""),
        };
        if !key.is_empty() {
            current = current.get(key)?;
        }
        while let Some(rest) = indexes.strip_prefix('[') {
            let (n, after) = rest.split_once(']')?;
            current = current.get(n.trim().parse::<usize>().ok()?)?;
            indexes = after;
        }
        if !indexes.is_empty() {
            return None;
        }
    }
    Some(current)
}

#[cfg(test)]
mod checks {
    use super::*;
    use std::time::Duration;

    fn response() -> HttpResponse {
        HttpResponse::new(
            201,
            vec![
                ("Content-Type".into(), "application/json".into()),
                ("X-Rate".into(), "7".into()),
            ],
            br#"{"data":{"id":42,"name":"Ann","ok":true,"none":null,"items":[{"id":"a"},{"id":"b"}]}}"#,
            Duration::from_millis(120),
        )
    }

    fn run(spec: &str) -> CheckResult {
        evaluate(&parse_check(spec).unwrap(), &response())
    }

    fn passes(spec: &str) -> bool {
        run(spec).passed
    }

    #[test]
    fn parses_target_op_and_value() {
        let c = parse_check("status == 200").unwrap();
        assert_eq!(c.target, Target::Status);
        assert_eq!(c.op, Op::Eq);
        assert_eq!(c.value, "200");
        let c = parse_check("# expect: header.X-Rate >= \"5\"").unwrap();
        assert_eq!(c.target, Target::Header("X-Rate".into()));
        assert_eq!(c.value, "5");
        assert_eq!(c.raw, "# expect: header.X-Rate >= \"5\"");
        let c = parse_check("body contains hello world").unwrap();
        assert_eq!(c.value, "hello world");
        assert_eq!(
            parse_check("json.a.b[0] !exists").unwrap().op,
            Op::NotExists
        );
    }

    #[test]
    fn parse_errors() {
        for bad in [
            "",
            "status",
            "status ==",
            "status ~ 200",
            "bogus == 1",
            "header. == 1",
            "json. exists",
            "status exists 200",
        ] {
            assert!(parse_check(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn status_time_size() {
        assert!(passes("status == 201"));
        assert!(!passes("status == 200"));
        assert!(passes("status != 200"));
        assert!(passes("time < 200"));
        assert!(passes("time <= 120"));
        assert!(!passes("time > 120"));
        assert!(passes("time >= 120"));
        assert!(passes("size > 10"));
        assert!(!passes("size < 10"));
    }

    #[test]
    fn header_is_case_insensitive() {
        assert!(passes("header.content-type contains json"));
        assert!(passes("header.X-RATE == 7"));
        assert!(passes("header.x-rate exists"));
        assert!(passes("header.x-missing !exists"));
        assert!(!passes("header.x-missing exists"));
        assert!(!passes("header.x-missing == 1"));
    }

    #[test]
    fn body_target() {
        assert!(passes("body contains \"Ann\""));
        assert!(!passes("body contains Bob"));
        assert!(passes("body exists"));
    }

    #[test]
    fn json_paths_and_indexes() {
        assert!(passes("json.data.id == 42"));
        assert!(passes("json.data.id == 42.0"));
        assert!(passes("json.data.name == Ann"));
        assert!(passes("json.data.ok == true"));
        assert!(passes("json.data.none == null"));
        assert!(passes("json.data.items[1].id == b"));
        assert!(passes("json.data.items[0].id == \"a\""));
        assert!(passes("json.data.items[2] !exists"));
        assert!(passes("json.data.nope !exists"));
        assert!(passes("json.data.items exists"));
        assert!(passes("json.data.id > 41"));
        assert_eq!(run("json.data.id == 1").actual.as_deref(), Some("42"));
    }

    #[test]
    fn json_on_non_json_body_is_missing() {
        let r = HttpResponse::new(200, vec![], b"plain", Duration::ZERO);
        let c = parse_check("json.a exists").unwrap();
        assert!(!evaluate(&c, &r).passed);
        assert!(evaluate(&parse_check("json.a !exists").unwrap(), &r).passed);
    }

    #[test]
    fn numeric_only_when_both_parse() {
        assert!(passes("json.data.name == Ann"));
        assert!(!passes("json.data.name < 5"));
        assert!(run("json.data.name < 5")
            .message
            .contains("not both numbers"));
        assert!(passes("json.data.id != abc"));
        assert!(passes("status == 201.0"));
    }

    #[test]
    fn message_reports_actual() {
        let r = run("status == 200");
        assert!(!r.passed);
        assert_eq!(r.actual.as_deref(), Some("201"));
        assert!(r.message.contains("status == 200"));
        assert!(r.message.contains("201"));
    }

    #[test]
    fn parses_captures() {
        let c = parse_capture("# capture: token = json.data.token").unwrap();
        assert_eq!(c.name, "token");
        assert_eq!(c.source, Target::Json("data.token".into()));
        assert_eq!(c.raw, "# capture: token = json.data.token");
        let c = parse_capture("# capture:  loc=header.Location").unwrap();
        assert_eq!(c.source, Target::Header("Location".into()));
        for bad in [
            "",
            "token",
            "= json.a",
            "a = status",
            "a = body",
            "a = nope.x",
            "a b = json.x",
        ] {
            assert!(parse_capture(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn applies_captures() {
        let caps: Vec<Capture> = [
            "a = json.data.id",
            "b = json.data.name",
            "c = json.data.ok",
            "d = json.data.items",
            "e = json.data.items[1]",
            "f = header.x-rate",
            "g = json.data.nope",
            "h = header.x-missing",
            "i = json.data.none",
        ]
        .iter()
        .map(|s| parse_capture(s).unwrap())
        .collect();
        let got = apply_captures(&caps, &response());
        let pairs: Vec<(&str, &str)> = got.iter().map(|(k, v)| (k.as_str(), v.as_str())).collect();
        assert_eq!(
            pairs,
            [
                ("a", "42"),
                ("b", "Ann"),
                ("c", "true"),
                ("d", r#"[{"id":"a"},{"id":"b"}]"#),
                ("e", r#"{"id":"b"}"#),
                ("f", "7"),
                ("i", "null"),
            ]
        );
    }
}
