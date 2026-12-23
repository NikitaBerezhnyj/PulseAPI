use indexmap::IndexMap;
use regex::Regex;
use std::sync::OnceLock;

const MAX_DEPTH: usize = 5;

#[derive(Debug, Clone, PartialEq)]
pub struct Resolved {
    pub text: String,
    pub unresolved: Vec<String>,
}

fn pattern() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\{\{\s*([A-Za-z0-9_.\-]+)\s*\}\}").unwrap())
}

#[derive(Debug, Clone, Default)]
pub struct VariableScope {
    pub file: IndexMap<String, String>,
    pub env: IndexMap<String, String>,
    pub cli: IndexMap<String, String>,
    pub runtime: IndexMap<String, String>,
}

impl VariableScope {
    pub fn merged(&self) -> IndexMap<String, String> {
        let mut all = self.file.clone();
        for layer in [&self.env, &self.cli, &self.runtime] {
            all.extend(layer.iter().map(|(k, v)| (k.clone(), v.clone())));
        }
        all
    }

    pub fn resolve(&self, text: &str) -> Resolved {
        resolve(text, &self.merged())
    }
}

pub fn resolve(text: &str, vars: &IndexMap<String, String>) -> Resolved {
    let mut unresolved = Vec::new();
    let text = expand(text, vars, &mut Vec::new(), &mut unresolved);
    Resolved { text, unresolved }
}

fn expand<'a>(
    text: &str,
    vars: &'a IndexMap<String, String>,
    stack: &mut Vec<&'a str>,
    unresolved: &mut Vec<String>,
) -> String {
    pattern()
        .replace_all(text, |caps: &regex::Captures| {
            let name = &caps[1];
            let known = vars.get_key_value(name);
            match known {
                Some((key, value)) if stack.len() < MAX_DEPTH && !stack.contains(&key.as_str()) => {
                    stack.push(key);
                    let out = expand(value, vars, stack, unresolved);
                    stack.pop();
                    out
                }
                _ => {
                    if !unresolved.iter().any(|n| n == name) {
                        unresolved.push(name.to_string());
                    }
                    caps[0].to_string()
                }
            }
        })
        .into_owned()
}

pub fn parse_value(raw: &str) -> String {
    let raw = raw.trim();
    let inner = match raw.strip_prefix('"').and_then(|r| r.strip_suffix('"')) {
        Some(inner) if raw.len() >= 2 => inner,
        _ => return raw.to_string(),
    };
    let mut out = String::with_capacity(inner.len());
    let mut chars = inner.chars().peekable();
    while let Some(c) = chars.next() {
        match (c, chars.peek()) {
            ('\\', Some('"')) | ('\\', Some('\\')) => out.push(chars.next().unwrap()),
            _ => out.push(c),
        }
    }
    out
}

pub fn format_value(value: &str) -> String {
    format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\""))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vars(pairs: &[(&str, &str)]) -> IndexMap<String, String> {
        pairs
            .iter()
            .map(|(k, v)| (k.to_string(), v.to_string()))
            .collect()
    }

    #[test]
    fn resolves_plain_and_spaced_names() {
        let r = resolve("{{a}}/{{ b }}/{{  a  }}", &vars(&[("a", "1"), ("b", "2")]));
        assert_eq!(r.text, "1/2/1");
        assert!(r.unresolved.is_empty());
    }

    #[test]
    fn names_allow_letters_digits_underscore_dash_dot() {
        let r = resolve("{{Ab_1-x.y}}", &vars(&[("Ab_1-x.y", "ok")]));
        assert_eq!(r.text, "ok");
    }

    #[test]
    fn invalid_names_are_left_alone_and_not_reported() {
        let r = resolve("{{a b}} {{}} {{a/b}}", &vars(&[]));
        assert_eq!(r.text, "{{a b}} {{}} {{a/b}}");
        assert!(r.unresolved.is_empty());
    }

    #[test]
    fn unresolved_are_kept_as_written_and_listed_once() {
        let r = resolve("{{x}} {{ y }} {{x}}", &vars(&[]));
        assert_eq!(r.text, "{{x}} {{ y }} {{x}}");
        assert_eq!(r.unresolved, vec!["x", "y"]);
    }

    #[test]
    fn values_reference_other_variables() {
        let r = resolve(
            "{{url}}",
            &vars(&[
                ("url", "{{host}}/api"),
                ("host", "h:{{port}}"),
                ("port", "80"),
            ]),
        );
        assert_eq!(r.text, "h:80/api");
        assert!(r.unresolved.is_empty());
    }

    #[test]
    fn nested_unresolved_is_reported() {
        let r = resolve("{{a}}", &vars(&[("a", "{{missing}}")]));
        assert_eq!(r.text, "{{missing}}");
        assert_eq!(r.unresolved, vec!["missing"]);
    }

    #[test]
    fn cycles_terminate() {
        let r = resolve("{{a}}", &vars(&[("a", "{{b}}"), ("b", "{{a}}")]));
        assert_eq!(r.text, "{{a}}");
        assert_eq!(r.unresolved, vec!["a"]);
        let r = resolve("{{s}}", &vars(&[("s", "x{{s}}")]));
        assert_eq!(r.text, "x{{s}}");
    }

    #[test]
    fn depth_limit_is_five() {
        let v = vars(&[
            ("a", "{{b}}"),
            ("b", "{{c}}"),
            ("c", "{{d}}"),
            ("d", "{{e}}"),
            ("e", "{{f}}"),
            ("f", "{{g}}"),
            ("g", "end"),
        ]);
        let r = resolve("{{a}}", &v);
        assert_eq!(r.text, "{{f}}");
        assert_eq!(r.unresolved, vec!["f"]);
        let r = resolve("{{c}}", &v);
        assert_eq!(r.text, "end");
    }

    #[test]
    fn quoted_and_unquoted_values_parse() {
        assert_eq!(parse_value(" \"abc\" "), "abc");
        assert_eq!(parse_value("abc"), "abc");
        assert_eq!(parse_value("\"\""), "");
        assert_eq!(parse_value("\""), "\"");
        assert_eq!(parse_value("\"C:\\dir\""), "C:\\dir");
    }

    #[test]
    fn values_with_quotes_and_backslashes_round_trip() {
        for v in [
            "say \"hi\"",
            "\"",
            "\"\"",
            "a\\",
            "a\\\"b",
            "C:\\dir\\",
            " pad ",
            "",
            "{{x}}",
        ] {
            assert_eq!(parse_value(&format_value(v)), v, "value {v:?}");
        }
        assert_eq!(format_value("a\"b"), "\"a\\\"b\"");
    }

    #[test]
    fn scope_precedence_runtime_cli_env_file() {
        let scope = VariableScope {
            file: vars(&[("a", "file"), ("b", "file"), ("c", "file"), ("d", "file")]),
            env: vars(&[("b", "env"), ("c", "env"), ("d", "env")]),
            cli: vars(&[("c", "cli"), ("d", "cli")]),
            runtime: vars(&[("d", "runtime")]),
        };
        let r = scope.resolve("{{a}} {{b}} {{c}} {{d}} {{e}}");
        assert_eq!(r.text, "file env cli runtime {{e}}");
        assert_eq!(r.unresolved, vec!["e"]);
    }

    #[test]
    fn scope_values_reference_other_layers() {
        let scope = VariableScope {
            file: vars(&[("url", "{{host}}/x"), ("host", "file-host")]),
            env: vars(&[("host", "env-host")]),
            ..Default::default()
        };
        assert_eq!(scope.resolve("{{url}}").text, "env-host/x");
    }
}
