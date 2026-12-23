use super::variables::parse_value;
use indexmap::IndexMap;
use std::path::{Path, PathBuf};

pub const DEFAULT_ENV: &str = "default";

fn env_path(http_path: &Path, name: Option<&str>) -> Option<PathBuf> {
    let stem = http_path.file_stem()?.to_str()?;
    let file = match name {
        None | Some(DEFAULT_ENV) => format!("{stem}.env"),
        Some(name) => format!("{stem}.{name}.env"),
    };
    Some(http_path.with_file_name(file))
}

pub fn discover(http_path: &Path) -> Vec<String> {
    let (Some(stem), Some(dir)) = (
        http_path.file_stem().and_then(|s| s.to_str()),
        http_path.parent(),
    ) else {
        return Vec::new();
    };
    let dir = if dir.as_os_str().is_empty() {
        Path::new(".")
    } else {
        dir
    };
    let Ok(entries) = std::fs::read_dir(dir) else {
        return Vec::new();
    };
    let mut names: Vec<String> = entries
        .flatten()
        .filter_map(|e| {
            let file = e.file_name().into_string().ok()?;
            let middle = file.strip_prefix(stem)?.strip_suffix(".env")?;
            match middle.strip_prefix('.') {
                None if middle.is_empty() => Some(DEFAULT_ENV.to_string()),
                Some(name) if !name.is_empty() => Some(name.to_string()),
                _ => None,
            }
        })
        .collect();
    names.sort_by(|a, b| (a != DEFAULT_ENV, a).cmp(&(b != DEFAULT_ENV, b)));
    names
}

pub fn load(http_path: &Path, name: Option<&str>) -> IndexMap<String, String> {
    let text = env_path(http_path, name)
        .and_then(|p| std::fs::read_to_string(p).ok())
        .unwrap_or_default();
    parse(&text)
}

fn parse(text: &str) -> IndexMap<String, String> {
    text.trim_start_matches('\u{feff}')
        .lines()
        .filter_map(|line| {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                return None;
            }
            let (key, value) = line.split_once('=')?;
            let key = key.trim();
            if key.is_empty() {
                return None;
            }
            Some((key.to_string(), parse_env_value(value)))
        })
        .collect()
}

fn parse_env_value(raw: &str) -> String {
    let raw = raw.trim();
    if raw.len() >= 2 && raw.starts_with('\'') && raw.ends_with('\'') {
        return raw[1..raw.len() - 1].to_string();
    }
    parse_value(raw)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    fn temp_dir() -> PathBuf {
        static N: AtomicUsize = AtomicUsize::new(0);
        let dir = std::env::temp_dir().join(format!(
            "pulseapi-env-{}-{}",
            std::process::id(),
            N.fetch_add(1, Ordering::SeqCst)
        ));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn discovers_default_and_named_sorted() {
        let dir = temp_dir();
        for f in [
            "api.env",
            "api.prod.env",
            "api.dev.env",
            "other.env",
            "api.http",
            "api..env",
            "apix.env",
        ] {
            std::fs::write(dir.join(f), "").unwrap();
        }
        assert_eq!(
            discover(&dir.join("api.http")),
            vec!["default", "dev", "prod"]
        );
    }

    #[test]
    fn discover_without_files_is_empty() {
        let dir = temp_dir();
        assert!(discover(&dir.join("api.http")).is_empty());
    }

    #[test]
    fn loads_default_and_named_files() {
        let dir = temp_dir();
        std::fs::write(dir.join("api.env"), "a=1\n").unwrap();
        std::fs::write(dir.join("api.prod.env"), "a=2\n").unwrap();
        let http = dir.join("api.http");
        assert_eq!(load(&http, None)["a"], "1");
        assert_eq!(load(&http, Some("default"))["a"], "1");
        assert_eq!(load(&http, Some("prod"))["a"], "2");
        assert!(load(&http, Some("missing")).is_empty());
    }

    #[test]
    fn parses_comments_quotes_and_order() {
        let dir = temp_dir();
        std::fs::write(
            dir.join("api.env"),
            "# comment\n\nZ=last\n token = abc=def \nq=\"a b\"\ns='x y'\nempty=\nnoequals\n=novalue\nA=first\n",
        )
        .unwrap();
        let env = load(&dir.join("api.http"), None);
        let pairs: Vec<_> = env.iter().map(|(k, v)| (k.as_str(), v.as_str())).collect();
        assert_eq!(
            pairs,
            vec![
                ("Z", "last"),
                ("token", "abc=def"),
                ("q", "a b"),
                ("s", "x y"),
                ("empty", ""),
                ("A", "first")
            ]
        );
    }
}
