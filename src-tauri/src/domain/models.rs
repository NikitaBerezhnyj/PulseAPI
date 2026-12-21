use indexmap::IndexMap;
use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HttpRequest {
    pub method: String,
    pub url: String,
    pub headers: IndexMap<String, String>,
    pub body: Option<String>,
    #[serde(default = "default_timeout")]
    pub timeout: Option<Duration>,
    #[serde(default = "default_follow_redirects")]
    pub follow_redirects: bool,
}

fn default_timeout() -> Option<Duration> {
    Some(Duration::from_secs(30))
}

fn default_follow_redirects() -> bool {
    true
}

impl Default for HttpRequest {
    fn default() -> Self {
        Self {
            method: "GET".to_string(),
            url: String::new(),
            headers: IndexMap::new(),
            body: None,
            timeout: default_timeout(),
            follow_redirects: true,
        }
    }
}

impl HttpRequest {
    pub fn new(method: impl Into<String>, url: impl Into<String>) -> Self {
        Self {
            method: method.into(),
            url: url.into(),
            ..Default::default()
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct HttpResponse {
    pub status: u16,
    pub headers: Vec<(String, String)>,
    pub body: String,
    pub is_binary: bool,
    pub time_ms: u64,
    pub size: usize,
}

impl HttpResponse {
    pub fn new(
        status: u16,
        headers: Vec<(String, String)>,
        bytes: &[u8],
        duration: Duration,
    ) -> Self {
        Self {
            status,
            headers,
            body: String::from_utf8_lossy(bytes).into_owned(),
            is_binary: std::str::from_utf8(bytes).is_err(),
            time_ms: duration.as_millis() as u64,
            size: bytes.len(),
        }
    }

    pub fn formatted_size(&self) -> String {
        match self.size {
            s if s < 1024 => format!("{} B", s),
            s if s < 1024 * 1024 => format!("{:.2} KB", s as f64 / 1024.0),
            s => format!("{:.2} MB", s as f64 / (1024.0 * 1024.0)),
        }
    }

    pub fn formatted_duration(&self) -> String {
        if self.time_ms < 1000 {
            format!("{} ms", self.time_ms)
        } else {
            format!("{:.2} s", self.time_ms as f64 / 1000.0)
        }
    }
}
