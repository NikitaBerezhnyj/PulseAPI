use std::time::Duration;

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct Summary {
    pub avg: Duration,
    pub min: Duration,
    pub max: Duration,
    pub p50: Duration,
    pub p95: Duration,
    pub p99: Duration,
}

pub fn summarize(durations: &[Duration]) -> Summary {
    if durations.is_empty() {
        return Summary::default();
    }
    let mut sorted = durations.to_vec();
    sorted.sort();
    let sum: Duration = sorted.iter().sum();
    Summary {
        avg: sum / sorted.len() as u32,
        min: sorted[0],
        max: sorted[sorted.len() - 1],
        p50: nearest_rank(&sorted, 50),
        p95: nearest_rank(&sorted, 95),
        p99: nearest_rank(&sorted, 99),
    }
}

fn nearest_rank(sorted: &[Duration], percentile: usize) -> Duration {
    let rank = (percentile * sorted.len()).div_ceil(100).max(1);
    sorted[rank - 1]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ms(values: &[u64]) -> Vec<Duration> {
        values.iter().map(|v| Duration::from_millis(*v)).collect()
    }

    #[test]
    fn empty_gives_zeroes() {
        assert_eq!(summarize(&[]), Summary::default());
    }

    #[test]
    fn single_value_fills_every_field() {
        let s = summarize(&ms(&[7]));
        let d = Duration::from_millis(7);
        assert_eq!(
            s,
            Summary {
                avg: d,
                min: d,
                max: d,
                p50: d,
                p95: d,
                p99: d
            }
        );
    }

    #[test]
    fn many_values_use_nearest_rank_regardless_of_order() {
        let mut values: Vec<u64> = (1..=100).collect();
        values.reverse();
        let s = summarize(&ms(&values));
        assert_eq!(s.min, Duration::from_millis(1));
        assert_eq!(s.max, Duration::from_millis(100));
        assert_eq!(s.p50, Duration::from_millis(50));
        assert_eq!(s.p95, Duration::from_millis(95));
        assert_eq!(s.p99, Duration::from_millis(99));
        assert_eq!(s.avg, Duration::from_micros(50_500));
    }

    #[test]
    fn nearest_rank_rounds_up() {
        let s = summarize(&ms(&[10, 20, 30, 40]));
        assert_eq!(s.p50, Duration::from_millis(20));
        assert_eq!(s.p95, Duration::from_millis(40));
    }
}
