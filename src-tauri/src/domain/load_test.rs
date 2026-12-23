use super::executor::{build_client, execute_with_client};
use super::models::HttpRequest;
use super::stats::summarize;
use serde::{Deserialize, Serialize, Serializer};
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

const PROGRESS_INTERVAL: Duration = Duration::from_millis(50);

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoadTestConfig {
    pub total_requests: usize,
    pub duration_secs: Option<u64>,
    pub concurrent: usize,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LoadTestResult {
    pub total_requests: usize,
    pub successful: usize,
    pub failed: usize,
    #[serde(serialize_with = "serialize_duration")]
    pub total_duration: Duration,
    #[serde(serialize_with = "serialize_duration")]
    pub avg_response_time: Duration,
    #[serde(serialize_with = "serialize_duration")]
    pub min_response_time: Duration,
    #[serde(serialize_with = "serialize_duration")]
    pub max_response_time: Duration,
    #[serde(serialize_with = "serialize_duration")]
    pub p50_response_time: Duration,
    #[serde(serialize_with = "serialize_duration")]
    pub p95_response_time: Duration,
    #[serde(serialize_with = "serialize_duration")]
    pub p99_response_time: Duration,
    pub requests_per_second: f64,
    pub errors: Vec<String>,
    pub status_codes: HashMap<u16, usize>,
    pub cancelled: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct LoadTestProgress {
    pub completed: usize,
    pub successful: usize,
    pub failed: usize,
    pub elapsed_ms: u128,
    pub total_requests: u128,
}

fn serialize_duration<S>(duration: &Duration, serializer: S) -> Result<S::Ok, S::Error>
where
    S: Serializer,
{
    #[derive(Serialize)]
    struct DurationMs {
        secs: u64,
        nanos: u32,
    }
    let d = DurationMs {
        secs: duration.as_secs(),
        nanos: duration.subsec_nanos(),
    };
    d.serialize(serializer)
}

#[derive(Default)]
struct Collected {
    durations: Vec<Duration>,
    errors: Vec<String>,
    status_codes: HashMap<u16, usize>,
    successful: usize,
    failed: usize,
    last_emit: Option<Instant>,
}

pub fn run_load_test<F>(
    request: HttpRequest,
    config: LoadTestConfig,
    cancel: Arc<AtomicBool>,
    on_progress: Option<F>,
) -> Result<LoadTestResult, String>
where
    F: Fn(LoadTestProgress) + Send + Sync + 'static,
{
    if config.concurrent < 1 {
        return Err("concurrent must be at least 1".to_string());
    }
    if config.total_requests < 1 {
        return Err("total_requests must be at least 1".to_string());
    }

    let client = build_client(&request).map_err(|e| e.to_string())?;
    let start = Instant::now();
    let next = Arc::new(AtomicUsize::new(0));
    let collected = Arc::new(Mutex::new(Collected::default()));
    let on_progress = on_progress.map(Arc::new);
    let total_requests = config.total_requests;

    let snapshot = |c: &Collected, start: Instant| LoadTestProgress {
        completed: c.successful + c.failed,
        successful: c.successful,
        failed: c.failed,
        elapsed_ms: start.elapsed().as_millis(),
        total_requests: total_requests as u128,
    };

    let handles: Vec<_> = (0..config.concurrent)
        .map(|_| {
            let request = request.clone();
            let client = client.clone();
            let cancel = Arc::clone(&cancel);
            let next = Arc::clone(&next);
            let collected = Arc::clone(&collected);
            let on_progress = on_progress.clone();
            let max_duration = config.duration_secs;

            thread::spawn(move || loop {
                if cancel.load(Ordering::Relaxed) {
                    break;
                }
                if max_duration.is_some_and(|max| start.elapsed().as_secs() >= max) {
                    break;
                }
                if next.fetch_add(1, Ordering::Relaxed) >= total_requests {
                    break;
                }

                let req_start = Instant::now();
                let outcome = execute_with_client(&client, request.clone());
                let elapsed = req_start.elapsed();

                let mut c = collected.lock().unwrap();
                match outcome {
                    Ok(response) => {
                        c.durations.push(elapsed);
                        *c.status_codes.entry(response.status).or_insert(0) += 1;
                        if response.status < 400 {
                            c.successful += 1;
                        } else {
                            c.failed += 1;
                        }
                    }
                    Err(e) => {
                        c.failed += 1;
                        c.errors.push(e.to_string());
                    }
                }

                if let Some(callback) = &on_progress {
                    let due = c
                        .last_emit
                        .map_or(true, |t| t.elapsed() >= PROGRESS_INTERVAL);
                    if due {
                        c.last_emit = Some(Instant::now());
                        callback(LoadTestProgress {
                            completed: c.successful + c.failed,
                            successful: c.successful,
                            failed: c.failed,
                            elapsed_ms: start.elapsed().as_millis(),
                            total_requests: total_requests as u128,
                        });
                    }
                }
            })
        })
        .collect();

    for handle in handles {
        handle
            .join()
            .map_err(|_| "load test worker panicked".to_string())?;
    }

    let total_duration = start.elapsed();
    let c = std::mem::take(&mut *collected.lock().unwrap());

    if let Some(callback) = &on_progress {
        callback(snapshot(&c, start));
    }

    let completed = c.successful + c.failed;
    let summary = summarize(&c.durations);
    let rps = if total_duration.as_secs_f64() > 0.0 {
        completed as f64 / total_duration.as_secs_f64()
    } else {
        0.0
    };

    Ok(LoadTestResult {
        total_requests: completed,
        successful: c.successful,
        failed: c.failed,
        total_duration,
        avg_response_time: summary.avg,
        min_response_time: summary.min,
        max_response_time: summary.max,
        p50_response_time: summary.p50,
        p95_response_time: summary.p95,
        p99_response_time: summary.p99,
        requests_per_second: rps,
        errors: c.errors,
        status_codes: c.status_codes,
        cancelled: cancel.load(Ordering::Relaxed),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(total: usize, concurrent: usize) -> Result<LoadTestResult, String> {
        run_load_test(
            HttpRequest::new("GET", "http://127.0.0.1:1/"),
            LoadTestConfig {
                total_requests: total,
                duration_secs: None,
                concurrent,
            },
            Arc::new(AtomicBool::new(false)),
            None::<fn(LoadTestProgress)>,
        )
    }

    #[test]
    fn rejects_zero_concurrency_and_zero_requests() {
        assert!(run(5, 0).is_err());
        assert!(run(0, 1).is_err());
    }

    #[test]
    fn cancelled_flag_stops_before_any_request() {
        let cancel = Arc::new(AtomicBool::new(true));
        let result = run_load_test(
            HttpRequest::new("GET", "http://127.0.0.1:1/"),
            LoadTestConfig {
                total_requests: 10,
                duration_secs: None,
                concurrent: 2,
            },
            cancel,
            None::<fn(LoadTestProgress)>,
        )
        .unwrap();
        assert!(result.cancelled);
        assert_eq!(result.total_requests, 0);
    }

    fn spawn_server(on_request: impl Fn(usize) -> u16 + Send + Sync + 'static) -> String {
        use std::io::{Read, Write};
        use std::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/", listener.local_addr().unwrap());
        let on_request = Arc::new(on_request);
        let seen = Arc::new(AtomicUsize::new(0));
        thread::spawn(move || {
            for stream in listener.incoming().flatten() {
                let on_request = Arc::clone(&on_request);
                let n = seen.fetch_add(1, Ordering::SeqCst) + 1;
                thread::spawn(move || {
                    let mut stream = stream;
                    let mut buf = [0u8; 1024];
                    let mut head = Vec::new();
                    while !head.windows(4).any(|w| w == b"\r\n\r\n") {
                        match stream.read(&mut buf) {
                            Ok(0) | Err(_) => return,
                            Ok(k) => head.extend_from_slice(&buf[..k]),
                        }
                    }
                    let status = on_request(n);
                    let _ = write!(
                        stream,
                        "HTTP/1.1 {status} X\r\nContent-Length: 2\r\nConnection: close\r\n\r\nok"
                    );
                });
            }
        });
        url
    }

    #[test]
    fn counts_and_status_codes_against_local_server() {
        let url = spawn_server(|n| if n % 5 == 0 { 500 } else { 200 });
        let result = run_load_test(
            HttpRequest::new("GET", &url),
            LoadTestConfig {
                total_requests: 20,
                duration_secs: None,
                concurrent: 4,
            },
            Arc::new(AtomicBool::new(false)),
            None::<fn(LoadTestProgress)>,
        )
        .unwrap();
        assert_eq!(result.total_requests, 20);
        assert_eq!(result.successful, 16);
        assert_eq!(result.failed, 4);
        assert_eq!(result.status_codes, HashMap::from([(200, 16), (500, 4)]));
        assert!(result.errors.is_empty());
        assert!(!result.cancelled);
    }

    #[test]
    fn cancellation_stops_before_all_requests_run() {
        let cancel = Arc::new(AtomicBool::new(false));
        let server_cancel = Arc::clone(&cancel);
        let url = spawn_server(move |n| {
            if n >= 8 {
                server_cancel.store(true, Ordering::SeqCst);
            }
            200
        });
        let result = run_load_test(
            HttpRequest::new("GET", &url),
            LoadTestConfig {
                total_requests: 500,
                duration_secs: None,
                concurrent: 4,
            },
            cancel,
            None::<fn(LoadTestProgress)>,
        )
        .unwrap();
        assert!(result.cancelled);
        assert!(result.total_requests >= 8);
        assert!(result.total_requests < 500);
    }
}
