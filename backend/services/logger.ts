import { env } from '../config/env.js';

const SENSITIVE_KEY_PATTERN = /(password|token|secret|authorization|cookie|apikey|api_key)/i;
const MAX_LATENCY_SAMPLES = 200;
const latencySamples: number[] = [];

let totalRequests = 0;
let serverErrors = 0;
let slowRequests = 0;

/** Recursively redacts sensitive fields before writing structured logs. */
export function redactSensitive(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSensitive);
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? '[REDACTED]' : redactSensitive(v);
    }
    return out;
  }
  return value;
}

export function recordApiTiming(durationMs: number, statusCode: number): void {
  totalRequests += 1;
  if (statusCode >= 500) serverErrors += 1;
  if (durationMs >= 500) slowRequests += 1;
  latencySamples.push(durationMs);
  if (latencySamples.length > MAX_LATENCY_SAMPLES) {
    latencySamples.shift();
  }
}

export function getApiLatencyMetrics() {
  if (latencySamples.length === 0) {
    return {
      totalRequests,
      serverErrors,
      slowRequests,
      avgMs: 0,
      p95Ms: 0,
    };
  }
  const sorted = [...latencySamples].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, n) => acc + n, 0);
  const p95Idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return {
    totalRequests,
    serverErrors,
    slowRequests,
    avgMs: Math.round((sum / sorted.length) * 10) / 10,
    p95Ms: Math.round(sorted[p95Idx] * 10) / 10,
  };
}

export function logInfo(event: string, meta?: Record<string, unknown>): void {
  const payload = {
    level: 'info',
    timestamp: new Date().toISOString(),
    event,
    ...(meta ? (redactSensitive(meta) as Record<string, unknown>) : {}),
  };
  console.log(JSON.stringify(payload));
}

export function logError(event: string, err: unknown, meta?: Record<string, unknown>): void {
  const message = err instanceof Error ? err.message : String(err);
  const payload = {
    level: 'error',
    timestamp: new Date().toISOString(),
    event,
    message,
    ...(meta ? (redactSensitive(meta) as Record<string, unknown>) : {}),
  };
  console.error(JSON.stringify(payload));
}

/** Sends a lightweight critical failure alert if ALERT_WEBHOOK_URL is configured. */
export async function notifyCriticalAlert(
  event: string,
  details: Record<string, unknown>,
): Promise<void> {
  if (!env.alertWebhookUrl) return;
  try {
    const safeDetails = redactSensitive(details);
    await fetch(env.alertWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'agilam-yoga-centre-api',
        environment: env.nodeEnv,
        event,
        timestamp: new Date().toISOString(),
        details: safeDetails,
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Never throw from alerting hook
  }
}
