use super::variables;
use crate::domain::checks::{self, Capture, Check};
use crate::domain::models::HttpRequest;
use indexmap::IndexMap;
use serde::Serialize;
use std::time::Duration;
use uuid::Uuid;

#[derive(Debug, Clone, Serialize)]
pub struct HttpFile {
    pub variables: IndexMap<String, String>,
    pub groups: Vec<RequestGroup>,
}

#[derive(Debug, Clone, Serialize)]
pub struct RequestGroup {
    pub id: Uuid,
    pub name: Option<String>,
    pub requests: Vec<NamedRequest>,
}

#[derive(Debug, Clone, Serialize)]
pub struct NamedRequest {
    pub id: Uuid,
    pub name: String,
    pub comments: Vec<String>,
    pub checks: Vec<Check>,
    pub captures: Vec<Capture>,
    pub check_errors: Vec<String>,
    pub request: HttpRequest,
}

#[derive(Debug, Clone)]
#[allow(clippy::large_enum_variant)]
pub enum Removed {
    Request {
        group_id: Uuid,
        index: usize,
        request: NamedRequest,
    },
    Group {
        index: usize,
        group: RequestGroup,
    },
}

impl NamedRequest {
    pub fn set_directives(&mut self, checks: &[String], captures: &[String]) {
        self.comments.retain(|c| {
            let d = c.trim().strip_prefix('#').map(str::trim);
            !d.is_some_and(|d| d.starts_with("expect:") || d.starts_with("capture:"))
        });
        self.checks.clear();
        self.captures.clear();
        self.check_errors.clear();
        for line in checks {
            match checks::parse_check(line) {
                Ok(check) => self.checks.push(check),
                Err(e) => self.reject(line, e),
            }
        }
        for line in captures {
            match checks::parse_capture(line) {
                Ok(capture) => self.captures.push(capture),
                Err(e) => self.reject(line, e),
            }
        }
    }

    fn reject(&mut self, line: &str, error: String) {
        let line = line.trim();
        self.check_errors.push(format!("{line}: {error}"));
        self.comments.push(line.to_string());
    }
}

#[derive(Default)]
struct Notes {
    comments: Vec<String>,
    checks: Vec<Check>,
    captures: Vec<Capture>,
    check_errors: Vec<String>,
}

impl HttpFile {
    pub fn parse(content: &str) -> Self {
        let mut variables = IndexMap::new();
        let mut groups = Vec::new();
        let mut current_group: Option<RequestGroup> = None;

        let lines: Vec<&str> = content.lines().collect();
        let mut i = 0;

        while i < lines.len() {
            let line = lines[i].trim();

            if line.starts_with('@') && line.contains('=') {
                let parts: Vec<&str> = line[1..].splitn(2, '=').collect();
                if parts.len() == 2 {
                    let key = parts[0].trim().to_string();
                    let value = variables::parse_value(parts[1]);
                    variables.insert(key, value);
                }
                i += 1;
                continue;
            }

            if !line.is_empty() && !line.starts_with('@') {
                break;
            }

            i += 1;
        }

        while i < lines.len() {
            let line = lines[i].trim();

            if line.is_empty() {
                i += 1;
                continue;
            }

            if line.starts_with("###") && line.contains("====") {
                if let Some(group) = current_group.take() {
                    groups.push(group);
                }

                i += 1;

                let mut group_name = None;
                while i < lines.len() {
                    let next_line = lines[i].trim();

                    if next_line.starts_with("###") && next_line.contains("=") {
                        let name = next_line
                            .trim_start_matches('#')
                            .replace("=", "")
                            .trim()
                            .to_string();

                        if !name.is_empty() {
                            group_name = Some(name);
                        }
                        i += 1;
                    } else if next_line.starts_with("###") {
                        break;
                    } else if next_line.is_empty() {
                        i += 1;
                    } else {
                        break;
                    }
                }

                current_group = Some(RequestGroup {
                    id: Uuid::new_v4(),
                    name: group_name,
                    requests: Vec::new(),
                });

                continue;
            }

            if line.starts_with("###") && !line.contains("====") {
                let request_name = line.trim_start_matches('#').trim().to_string();
                i += 1;

                if let Some((request, notes)) = Self::parse_single_request(&lines, &mut i) {
                    let named = NamedRequest {
                        id: Uuid::new_v4(),
                        name: request_name,
                        comments: notes.comments,
                        checks: notes.checks,
                        captures: notes.captures,
                        check_errors: notes.check_errors,
                        request,
                    };

                    if let Some(ref mut group) = current_group {
                        group.requests.push(named);
                    } else {
                        current_group = Some(RequestGroup {
                            id: Uuid::new_v4(),
                            name: None,
                            requests: vec![named],
                        });
                    }
                }
                continue;
            }

            i += 1;
        }

        if let Some(group) = current_group {
            groups.push(group);
        }

        HttpFile { variables, groups }
    }

    pub fn ungrouped_mut(&mut self) -> &mut RequestGroup {
        if self.groups.first().is_none_or(|g| g.name.is_some()) {
            self.groups.insert(
                0,
                RequestGroup {
                    id: Uuid::new_v4(),
                    name: None,
                    requests: Vec::new(),
                },
            );
        }
        &mut self.groups[0]
    }

    pub fn remove_request(&mut self, id: Uuid) -> Option<Removed> {
        self.groups.iter_mut().find_map(|group| {
            let index = group.requests.iter().position(|r| r.id == id)?;
            Some(Removed::Request {
                group_id: group.id,
                index,
                request: group.requests.remove(index),
            })
        })
    }

    pub fn remove_group(&mut self, id: Uuid) -> Option<Removed> {
        let index = self.groups.iter().position(|g| g.id == id)?;
        Some(Removed::Group {
            index,
            group: self.groups.remove(index),
        })
    }

    pub fn restore(&mut self, removed: Removed) {
        match removed {
            Removed::Request {
                group_id,
                index,
                request,
            } => {
                let at = match self.groups.iter().position(|g| g.id == group_id) {
                    Some(i) => i,
                    None => {
                        self.ungrouped_mut();
                        0
                    }
                };
                let group = &mut self.groups[at];
                group
                    .requests
                    .insert(index.min(group.requests.len()), request);
            }
            Removed::Group { index, group } => {
                self.groups.insert(index.min(self.groups.len()), group);
            }
        }
    }

    fn is_comment(line: &str) -> bool {
        let line = line.trim();
        (line.starts_with('#') && !line.starts_with("###")) || line.starts_with("//")
    }

    fn parse_single_request(lines: &[&str], i: &mut usize) -> Option<(HttpRequest, Notes)> {
        let mut notes = Notes::default();
        let mut settings = HttpRequest::default();
        while *i < lines.len() && (lines[*i].trim().is_empty() || Self::is_comment(lines[*i])) {
            if !lines[*i].trim().is_empty() {
                Self::take_comment(lines[*i], &mut notes, &mut settings);
            }
            *i += 1;
        }
        if *i >= lines.len() {
            return None;
        }

        let method: String;
        let url: String;
        let mut headers = IndexMap::new();
        let mut body_lines: Vec<&str> = Vec::new();
        let mut in_body = false;

        let first_line = lines[*i].trim();
        let parts: Vec<&str> = first_line.split_whitespace().collect();

        if parts.len() >= 2 {
            method = parts[0].to_string();
            url = parts[1].to_string();
        } else {
            return None;
        }

        *i += 1;

        while *i < lines.len() {
            let line = lines[*i];

            if line.trim().starts_with("###") {
                break;
            }

            if in_body {
                if !(body_lines.is_empty() && line.trim().is_empty()) {
                    body_lines.push(line);
                }
            } else if line.trim().is_empty() {
                in_body = true;
            } else if Self::is_comment(line) {
                Self::take_comment(line, &mut notes, &mut settings);
            } else if let Some((key, value)) = line.split_once(':') {
                headers.insert(key.trim().to_string(), value.trim().to_string());
            } else {
                in_body = true;
                body_lines.push(line);
            }

            *i += 1;
        }

        while body_lines.last().is_some_and(|l| l.trim().is_empty()) {
            body_lines.pop();
        }

        let body = if body_lines.is_empty() {
            None
        } else {
            Some(body_lines.join("\n"))
        };

        Some((
            HttpRequest {
                method,
                url,
                headers,
                body,
                timeout: settings.timeout,
                follow_redirects: settings.follow_redirects,
            },
            notes,
        ))
    }

    fn take_comment(line: &str, notes: &mut Notes, settings: &mut HttpRequest) {
        let line = line.trim();
        let comments = &mut notes.comments;
        let directive = line.strip_prefix('#').map(str::trim);
        if directive.is_some_and(|d| d.starts_with("expect:")) {
            match checks::parse_check(line) {
                Ok(check) => notes.checks.push(check),
                Err(e) => {
                    notes.check_errors.push(format!("{line}: {e}"));
                    comments.push(line.to_string());
                }
            }
            return;
        }
        if directive.is_some_and(|d| d.starts_with("capture:")) {
            match checks::parse_capture(line) {
                Ok(capture) => notes.captures.push(capture),
                Err(e) => {
                    notes.check_errors.push(format!("{line}: {e}"));
                    comments.push(line.to_string());
                }
            }
            return;
        }
        match directive {
            Some("@no-redirect") => settings.follow_redirects = false,
            Some(d) => match d
                .strip_prefix("@timeout ")
                .and_then(|n| n.trim().parse::<u64>().ok())
            {
                Some(secs) => settings.timeout = Some(Duration::from_secs(secs)),
                None => comments.push(line.to_string()),
            },
            None => comments.push(line.to_string()),
        }
    }

    pub fn replace_variables(&self, text: &str) -> String {
        variables::resolve(text, &self.variables).text
    }

    pub fn apply_variables(&self, mut request: HttpRequest) -> HttpRequest {
        request.url = self.replace_variables(&request.url);

        for (_, value) in request.headers.iter_mut() {
            *value = self.replace_variables(value);
        }

        if let Some(ref body) = request.body {
            request.body = Some(self.replace_variables(body));
        }

        request
    }

    pub fn to_http_string(&self) -> String {
        let mut result = String::new();

        for (key, value) in &self.variables {
            result.push_str(&format!("@{} = {}\n", key, variables::format_value(value)));
        }

        if !self.variables.is_empty() {
            result.push('\n');
        }

        for group in &self.groups {
            if let Some(ref name) = group.name {
                result.push_str("### ==================================\n");
                result.push_str(&format!("### ============= {} =============\n", name));
                result.push_str("### ==================================\n");
            }

            for named_req in &group.requests {
                result.push_str(&format!("### {}\n", named_req.name));
                for comment in &named_req.comments {
                    result.push_str(comment);
                    result.push('\n');
                }
                for check in &named_req.checks {
                    result.push_str(&check.raw);
                    result.push('\n');
                }
                for capture in &named_req.captures {
                    result.push_str(&capture.raw);
                    result.push('\n');
                }
                let defaults = HttpRequest::default();
                if let Some(t) = named_req.request.timeout {
                    if Some(t) != defaults.timeout {
                        result.push_str(&format!("# @timeout {}\n", t.as_secs()));
                    }
                }
                if !named_req.request.follow_redirects {
                    result.push_str("# @no-redirect\n");
                }
                result.push_str(&format!(
                    "{} {}\n",
                    named_req.request.method, named_req.request.url
                ));

                for (key, value) in &named_req.request.headers {
                    result.push_str(&format!("{}: {}\n", key, value));
                }

                if let Some(ref body) = named_req.request.body {
                    result.push('\n');
                    result.push_str(body);
                    result.push('\n');
                }

                result.push('\n');
            }
        }

        result
    }
}

#[cfg(test)]
mod parser {
    use super::*;

    const FIXTURE: &str = r#"@zeta = "last-alphabetically"
@baseUrl = "https://api.example.com"
@alpha = "first-alphabetically"

### Health
GET {{baseUrl}}/health

### ==================================
### ============= Users Api =============
### ==================================
### Create user
POST {{baseUrl}}/users
Content-Type: application/json
X-Request-Id: 42
Authorization: Bearer {{zeta}}
Accept: */*

{
  "name": "Ann"
}

### List users
GET {{baseUrl}}/users
X-Trace: on
"#;

    #[allow(clippy::type_complexity)]
    fn shape(
        file: &HttpFile,
    ) -> (
        Vec<(String, String)>,
        Vec<(
            Option<String>,
            Vec<(String, Vec<(String, String)>, Option<String>)>,
        )>,
    ) {
        let vars = file
            .variables
            .iter()
            .map(|(k, v)| (k.clone(), v.clone()))
            .collect();
        let groups = file
            .groups
            .iter()
            .map(|g| {
                let reqs = g
                    .requests
                    .iter()
                    .map(|r| {
                        let headers = r
                            .request
                            .headers
                            .iter()
                            .map(|(k, v)| (k.clone(), v.clone()))
                            .collect();
                        (r.name.clone(), headers, r.request.body.clone())
                    })
                    .collect();
                (g.name.clone(), reqs)
            })
            .collect();
        (vars, groups)
    }

    #[test]
    fn parse_keeps_variable_and_header_order() {
        let file = HttpFile::parse(FIXTURE);
        let keys: Vec<_> = file.variables.keys().map(String::as_str).collect();
        assert_eq!(keys, ["zeta", "baseUrl", "alpha"]);

        let create = &file.groups[1].requests[0].request;
        let headers: Vec<_> = create.headers.keys().map(String::as_str).collect();
        assert_eq!(
            headers,
            ["Content-Type", "X-Request-Id", "Authorization", "Accept"]
        );
    }

    #[test]
    fn round_trip_keeps_order_and_names() {
        let first = HttpFile::parse(FIXTURE);
        let saved = first.to_http_string();
        let second = HttpFile::parse(&saved);

        assert_eq!(shape(&first), shape(&second));
        assert_eq!(second.groups[0].name, None);
        assert_eq!(second.groups[1].name.as_deref(), Some("Users Api"));
        assert_eq!(
            second.groups[1].requests[0].request.body.as_deref(),
            Some("{\n  \"name\": \"Ann\"\n}")
        );
    }

    #[test]
    fn save_is_stable_after_first_round_trip() {
        let saved = HttpFile::parse(FIXTURE).to_http_string();
        assert_eq!(HttpFile::parse(&saved).to_http_string(), saved);
    }

    #[test]
    fn saved_file_differs_from_input_only_in_whitespace() {
        let saved = HttpFile::parse(FIXTURE).to_http_string();
        let squash = |s: &str| s.split_whitespace().collect::<Vec<_>>().join(" ");
        assert_eq!(squash(&saved), squash(FIXTURE));
    }

    const COMMENTED: &str = "### Note\n# first comment\n// second comment\nPOST https://x.test/a\nContent-Type: text/plain\n\nfirst paragraph\n\nsecond: paragraph\n\n\nthird\n\n";

    #[test]
    fn body_keeps_inner_blank_lines() {
        let file = HttpFile::parse(COMMENTED);
        let req = &file.groups[0].requests[0];
        assert_eq!(
            req.request.body.as_deref(),
            Some("first paragraph\n\nsecond: paragraph\n\n\nthird")
        );
    }

    #[test]
    fn comments_are_stored_not_headers_or_body() {
        let file = HttpFile::parse(COMMENTED);
        let req = &file.groups[0].requests[0];
        assert_eq!(req.comments, ["# first comment", "// second comment"]);
        assert_eq!(req.request.headers.len(), 1);
    }

    #[test]
    fn comment_inside_header_block_is_a_comment() {
        let file = HttpFile::parse("### A\nGET https://x.test\nA: 1\n# mid\nB: 2\n");
        let req = &file.groups[0].requests[0];
        assert_eq!(req.comments, ["# mid"]);
        let keys: Vec<_> = req.request.headers.keys().map(String::as_str).collect();
        assert_eq!(keys, ["A", "B"]);
        assert_eq!(req.request.body, None);
    }

    #[test]
    fn colon_line_after_blank_without_headers_is_body() {
        let file = HttpFile::parse("### A\nPOST https://x.test\n\nkey: value\n");
        let req = &file.groups[0].requests[0];
        assert!(req.request.headers.is_empty());
        assert_eq!(req.request.body.as_deref(), Some("key: value"));
    }

    #[test]
    fn hash_line_inside_body_stays_body() {
        let file = HttpFile::parse("### A\nPOST https://x.test\n\n# not a comment\n");
        let req = &file.groups[0].requests[0];
        assert!(req.comments.is_empty());
        assert_eq!(req.request.body.as_deref(), Some("# not a comment"));
    }

    #[test]
    fn commented_multi_paragraph_request_round_trips_unchanged() {
        assert_eq!(HttpFile::parse(COMMENTED).to_http_string(), COMMENTED);
    }

    #[test]
    fn timeout_and_no_redirect_directives_round_trip() {
        let src = "### A\n# note\n# @timeout 5\n# @no-redirect\nGET https://x.test\n\n";
        let file = HttpFile::parse(src);
        let req = &file.groups[0].requests[0];
        assert_eq!(req.request.timeout, Some(Duration::from_secs(5)));
        assert!(!req.request.follow_redirects);
        assert_eq!(req.comments, ["# note"]);

        let saved = file.to_http_string();
        assert_eq!(
            saved,
            "### A\n# note\n# @timeout 5\n# @no-redirect\nGET https://x.test\n\n"
        );
        let again = &HttpFile::parse(&saved).groups[0].requests[0];
        assert_eq!(again.request.timeout, Some(Duration::from_secs(5)));
        assert!(!again.request.follow_redirects);
    }

    #[test]
    fn set_directives_keeps_malformed_lines_as_comments() {
        let mut req = root_request("R");
        req.comments.push("# note".into());
        req.set_directives(
            &["# expect: status == 200".into(), "# expect: status".into()],
            &["# capture: id = json.id".into()],
        );
        assert_eq!(req.checks.len(), 1);
        assert_eq!(req.captures.len(), 1);
        assert_eq!(req.check_errors.len(), 1);
        assert_eq!(req.comments, vec!["# note", "# expect: status"]);

        req.set_directives(&["# expect: status == 201".into()], &[]);
        assert_eq!(req.comments, vec!["# note"]);
        assert!(req.check_errors.is_empty() && req.captures.is_empty());
    }

    fn root_request(name: &str) -> NamedRequest {
        NamedRequest {
            id: Uuid::new_v4(),
            name: name.to_string(),
            comments: Vec::new(),
            checks: Vec::new(),
            captures: Vec::new(),
            check_errors: Vec::new(),
            request: HttpRequest::new("GET".to_string(), "https://x.test".to_string()),
        }
    }

    #[test]
    fn ungrouped_is_created_in_empty_file_and_round_trips() {
        let mut file = HttpFile::parse("");
        file.ungrouped_mut().requests.push(root_request("Root"));

        let again = HttpFile::parse(&file.to_http_string());
        assert_eq!(again.groups.len(), 1);
        assert_eq!(again.groups[0].name, None);
        assert_eq!(again.groups[0].requests[0].name, "Root");
    }

    #[test]
    fn ungrouped_is_created_first_in_banner_first_file() {
        let src = "### ==================================\n### ============= Users =============\n### ==================================\n### List\nGET https://x.test/users\n\n";
        let mut file = HttpFile::parse(src);
        file.ungrouped_mut().requests.push(root_request("Root"));

        let again = HttpFile::parse(&file.to_http_string());
        assert_eq!(again.groups.len(), 2);
        assert_eq!(again.groups[0].name, None);
        assert_eq!(again.groups[0].requests[0].name, "Root");
        assert_eq!(again.groups[1].name.as_deref(), Some("Users"));
        assert_eq!(again.groups[1].requests[0].name, "List");
    }

    #[test]
    fn ungrouped_reuses_existing_first_group() {
        let mut file = HttpFile::parse(FIXTURE);
        let id = file.groups[0].id;
        assert_eq!(file.ungrouped_mut().id, id);
        assert_eq!(file.groups.len(), 2);
    }

    #[test]
    fn defaults_are_not_written() {
        let saved = HttpFile::parse("### A\n# @timeout 30\nGET https://x.test\n").to_http_string();
        assert_eq!(saved, "### A\nGET https://x.test\n\n");
    }

    #[test]
    fn invalid_timeout_stays_a_plain_comment() {
        let file = HttpFile::parse("### A\n# @timeout soon\nGET https://x.test\n");
        let req = &file.groups[0].requests[0];
        assert_eq!(req.comments, ["# @timeout soon"]);
        assert_eq!(req.request.timeout, Some(Duration::from_secs(30)));
    }

    #[test]
    fn expect_lines_are_parsed_and_written_back_verbatim() {
        let src = "### A\n# note\n# expect: status == 200\n# expect:   json.data.id  >=  \"3\"\nGET https://x.test\n\n";
        let file = HttpFile::parse(src);
        let req = &file.groups[0].requests[0];
        assert_eq!(req.checks.len(), 2);
        assert_eq!(req.checks[0].target, checks::Target::Status);
        assert_eq!(req.comments, ["# note"]);
        assert!(req.check_errors.is_empty());
        assert_eq!(
            file.to_http_string(),
            "### A\n# note\n# expect: status == 200\n# expect:   json.data.id  >=  \"3\"\nGET https://x.test\n\n"
        );
    }

    #[test]
    fn malformed_expect_is_kept_as_comment_and_reported() {
        let src = "### A\n# expect: status ~ 200\n# expect: status == 200\nGET https://x.test\n\n";
        let file = HttpFile::parse(src);
        let req = &file.groups[0].requests[0];
        assert_eq!(req.comments, ["# expect: status ~ 200"]);
        assert_eq!(req.checks.len(), 1);
        assert_eq!(req.check_errors.len(), 1);
        assert!(req.check_errors[0].contains("unknown operator"));
        assert_eq!(file.to_http_string(), src);
    }

    #[test]
    fn capture_lines_are_parsed_and_written_back_verbatim() {
        let src = "### A\n# capture: bad\n# expect: status == 200\n# capture: token = json.data.token\n# capture:  loc=header.Location\nGET https://x.test\n\n";
        let file = HttpFile::parse(src);
        let req = &file.groups[0].requests[0];
        assert_eq!(req.captures.len(), 2);
        assert_eq!(req.captures[0].name, "token");
        assert_eq!(req.comments, ["# capture: bad"]);
        assert_eq!(req.check_errors.len(), 1);
        assert_eq!(file.to_http_string(), src);
    }

    #[test]
    fn restoring_a_removed_request_brings_back_the_exact_file() {
        let mut file = HttpFile::parse(FIXTURE);
        let before = file.to_http_string();
        let id = file.groups[1].requests[0].id;
        let removed = file.remove_request(id).unwrap();
        assert_ne!(file.to_http_string(), before);
        file.restore(removed);
        assert_eq!(file.to_http_string(), before);
    }

    #[test]
    fn restoring_a_removed_group_brings_back_the_exact_file() {
        let mut file = HttpFile::parse(FIXTURE);
        let before = file.to_http_string();
        let id = file.groups[1].id;
        let removed = file.remove_group(id).unwrap();
        assert_ne!(file.to_http_string(), before);
        file.restore(removed);
        assert_eq!(file.to_http_string(), before);
    }

    #[test]
    fn removing_an_unknown_id_changes_nothing() {
        let mut file = HttpFile::parse(FIXTURE);
        assert!(file.remove_request(Uuid::new_v4()).is_none());
        assert!(file.remove_group(Uuid::new_v4()).is_none());
    }
}
