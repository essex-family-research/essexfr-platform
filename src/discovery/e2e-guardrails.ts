// Safety guardrails for the Discover integration E2E (`tools/e2e-discover.mjs
// --mode=integration`, task 5.2; spec DX-17; design D9).
//
// Pure functions only (no I/O, no Node/Worker globals beyond WHATWG URL):
//   - validateIntegrationEnv(env)  -> ok + config, or refusal issues
//   - syntheticNamespace(runId)    -> `synthetic-discover-<run-id>`
//   - runCleanup(...) / withRetry  -> finally-cleanup with retries
//   - integrationExitCode(...)     -> 0 ok / 1 journey fail / 2 refusal or
//                                     preflight fail / 4 cleanup failure
//   - redaction helpers            -> never log connection strings, tokens,
//                                     cookies or session headers
//
// The integration run refuses BEFORE any write when configuration is missing,
// points at a production host/branch, or is ambiguous. Env names are part of
// the public contract documented in docs/discover-testing.md §7.

export const REQUIRED_INTEGRATION_ENV = [
  "DISCOVER_E2E_PLATFORM_URL",
  "DISCOVER_E2E_STUDIO_URL",
  "DISCOVER_E2E_DATABASE_URL",
  "DISCOVER_E2E_BRANCH",
  "DISCOVER_E2E_ALLOW_DEV",
] as const;

export type RequiredIntegrationEnvName = (typeof REQUIRED_INTEGRATION_ENV)[number];

/** Optional env names (names only; values are never printed or reported). */
export const OPTIONAL_INTEGRATION_ENV = [
  "DISCOVER_E2E_RUN_ID",
  "DISCOVER_E2E_ALLOW_DEV_BRANCH",
  "DISCOVER_E2E_STUDIO_API_TOKEN",
] as const;

export const SYNTHETIC_NAMESPACE_PREFIX = "synthetic-discover-";

/** Exit codes of the integration mode. */
export const INTEGRATION_EXIT_OK = 0;
export const INTEGRATION_EXIT_JOURNEY_FAILED = 1;
export const INTEGRATION_EXIT_REFUSED = 2;
export const INTEGRATION_EXIT_CLEANUP_FAILED = 4;

/** Branch names that always refuse (production or database default). */
export const FORBIDDEN_BRANCH_NAMES = [
  "main",
  "master",
  "production",
  "prod",
  "primary",
  "default",
] as const;

/** Production apex domains; subdomains may only be used with preview/dev label. */
export const PRODUCTION_DOMAINS = ["essexfr.org", "www.essexfr.org"] as const;

export type GuardrailCode =
  | "MISSING_CONFIG"
  | "NOT_OPTED_IN"
  | "PRODUCTION_TARGET"
  | "PRODUCTION_BRANCH"
  | "AMBIGUOUS_TARGET"
  | "INVALID_TARGET";

export interface GuardrailIssue {
  code: GuardrailCode;
  /** Env variable name or config field the issue refers to (never its value). */
  field: string;
  message: string;
}

export type IntegrationEnv = Record<string, string | undefined>;

export interface IntegrationConfig {
  platformUrl: string;
  platformOrigin: string;
  platformHost: string;
  studioUrl: string;
  studioOrigin: string;
  studioHost: string;
  /** Connection string — never logged or written to reports. */
  databaseUrl: string;
  databaseHost: string;
  branch: string;
  runId: string;
  namespace: string;
  /** Optional studio admin/API token — never logged or written to reports. */
  studioApiToken?: string;
}

export type ValidationResult =
  | { ok: true; config: IntegrationConfig }
  | { ok: false; issues: GuardrailIssue[] };

function issue(code: GuardrailCode, field: string, message: string): GuardrailIssue {
  return { code, field, message };
}

function envValue(env: IntegrationEnv, name: string): string | null {
  const raw = env[name];
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed === "" ? null : trimmed;
}

const HOST_ENV_LABEL_RE = /(^|[-_.])(preview|dev|development|staging|test)([-_.]|$)/i;

function hostHasNonProductionLabel(hostname: string): boolean {
  const labels = hostname.toLowerCase().replace(/\.$/, "").split(".");
  // Ignore the TLD (e.g. a bare `example.dev` is not a preview target).
  if (labels.length < 2) return false;
  for (const label of labels.slice(0, -1)) {
    if (HOST_ENV_LABEL_RE.test(label)) return true;
  }
  return false;
}

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "[::1]";
}

function isIpLiteral(hostname: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
}

function looksLikeProductionHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (h === "essexfr.org" || h === "www.essexfr.org" || h.endsWith(".essexfr.org")) {
    return true;
  }
  const labels = h.split(".");
  return labels.some((l) => l === "prod" || l === "production");
}

export type HostClass = "local" | "preview";

export type HostClassification =
  | { ok: true; kind: HostClass; hostname: string }
  | { ok: false; issue: GuardrailIssue };

/**
 * Classify a target hostname. Only loopback, clearly preview/dev-labelled
 * hosts, and Neon endpoints (for the database URL) are accepted; production
 * domains and ambiguous hosts are refused.
 */
export function classifyTargetHost(
  hostnameRaw: string,
  field: string,
  opts: { allowNeon?: boolean } = {},
): HostClassification {
  const hostname = hostnameRaw.toLowerCase().replace(/\.$/, "");
  if (hostname === "") {
    return { ok: false, issue: issue("INVALID_TARGET", field, "host is empty") };
  }
  if (isLoopbackHost(hostname)) {
    return { ok: true, kind: "local", hostname };
  }
  if (looksLikeProductionHost(hostname)) {
    // e.g. preview.essexfr.org / dev.essexfr.org are only accepted with a
    // non-production environment label AND must not be the apex/www domain.
    const apex = hostname === "essexfr.org" || hostname === "www.essexfr.org";
    if (apex || !hostHasNonProductionLabel(hostname)) {
      return {
        ok: false,
        issue: issue("PRODUCTION_TARGET", field, "refusing a production hostname"),
      };
    }
    return { ok: true, kind: "preview", hostname };
  }
  if (isIpLiteral(hostname)) {
    return {
      ok: false,
      issue: issue("AMBIGUOUS_TARGET", field, "refusing a non-loopback IP address"),
    };
  }
  if (hostname.endsWith(".neon.tech")) {
    if (!opts.allowNeon) {
      return {
        ok: false,
        issue: issue("AMBIGUOUS_TARGET", field, "database host is not a platform/studio target"),
      };
    }
    return { ok: true, kind: "preview", hostname };
  }
  if (opts.allowNeon) {
    // A database URL must be Neon (.neon.tech) or loopback; anything else is
    // an ambiguous target and could be a production database.
    return {
      ok: false,
      issue: issue("AMBIGUOUS_TARGET", field, "database host must be a Neon (.neon.tech) endpoint or localhost"),
    };
  }
  if (hostname.endsWith(".workers.dev")) {
    if (hostHasNonProductionLabel(hostname)) return { ok: true, kind: "preview", hostname };
    return {
      ok: false,
      issue: issue("AMBIGUOUS_TARGET", field, "workers.dev host is not clearly a preview/dev worker"),
    };
  }
  if (hostHasNonProductionLabel(hostname)) {
    return { ok: true, kind: "preview", hostname };
  }
  return {
    ok: false,
    issue: issue("AMBIGUOUS_TARGET", field, "host is not clearly a preview/dev/local target"),
  };
}

function parseHttpTarget(
  raw: string,
  field: string,
): { ok: true; url: URL; host: string } | { ok: false; issue: GuardrailIssue } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, issue: issue("INVALID_TARGET", field, "is not a valid URL") };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, issue: issue("INVALID_TARGET", field, "must use http or https") };
  }
  if (url.username !== "" || url.password !== "") {
    return {
      ok: false,
      issue: issue("INVALID_TARGET", field, "must not embed credentials in the URL"),
    };
  }
  const classified = classifyTargetHost(url.hostname, field);
  if (!classified.ok) return { ok: false, issue: classified.issue };
  return { ok: true, url, host: classified.hostname };
}

function parseDatabaseTarget(
  raw: string,
  field: string,
): { ok: true; url: URL; host: string } | { ok: false; issue: GuardrailIssue } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, issue: issue("INVALID_TARGET", field, "is not a valid database URL") };
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    return { ok: false, issue: issue("INVALID_TARGET", field, "must be a postgres:// URL") };
  }
  if (url.hostname === "") {
    return { ok: false, issue: issue("INVALID_TARGET", field, "database host is missing") };
  }
  const classified = classifyTargetHost(url.hostname, field, { allowNeon: true });
  if (!classified.ok) return { ok: false, issue: classified.issue };
  return { ok: true, url, host: classified.hostname };
}

export function isForbiddenBranch(branch: string): boolean {
  const normalized = branch.trim().toLowerCase();
  if (normalized === "") return true;
  if ((FORBIDDEN_BRANCH_NAMES as readonly string[]).includes(normalized)) return true;
  const tokens = normalized.split(/[-_/.\s]+/).filter(Boolean);
  return tokens.some(
    (t) => t === "prod" || t === "production" || t === "main" || t === "master" || t === "primary",
  );
}

export function validateRunId(raw: string): boolean {
  return /^[a-z0-9][a-z0-9-]{2,40}$/.test(raw);
}

/** Deterministic-safe default run id (lowercase, 3..41 chars). */
export function generateRunId(now: number = Date.now(), random: number = Math.random()): string {
  const stamp = now.toString(36).toLowerCase();
  const rand = Math.floor(random * 0xffffffff)
    .toString(36)
    .padStart(6, "0")
    .slice(0, 6);
  return `r${stamp}${rand}`.replace(/[^a-z0-9]/g, "").slice(0, 40);
}

export function syntheticNamespace(runId: string): string {
  if (!validateRunId(runId)) {
    throw new Error("invalid run id: expected ^[a-z0-9][a-z0-9-]{2,40}$");
  }
  return `${SYNTHETIC_NAMESPACE_PREFIX}${runId}`;
}

export function isSyntheticName(value: string, runId: string): boolean {
  return value.startsWith(syntheticNamespace(runId));
}

/** Namespaced kebab slug for a synthetic fixture label. */
export function syntheticSlug(runId: string, label: string): string {
  const ns = syntheticNamespace(runId);
  const safe = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${ns}-${safe || "item"}`;
}

/**
 * Validate all integration env configuration. Pure; collects every issue so a
 * refusal explains all missing/unsafe settings at once (env NAMES only, never
 * values).
 */
export function validateIntegrationEnv(env: IntegrationEnv): ValidationResult {
  const issues: GuardrailIssue[] = [];

  for (const name of REQUIRED_INTEGRATION_ENV) {
    if (envValue(env, name) === null) {
      issues.push(issue("MISSING_CONFIG", name, "required environment variable is missing or empty"));
    }
  }

  const allowDev = envValue(env, "DISCOVER_E2E_ALLOW_DEV");
  if (allowDev !== null && allowDev !== "1") {
    issues.push(
      issue("NOT_OPTED_IN", "DISCOVER_E2E_ALLOW_DEV", "must be exactly 1 to opt in to a Neon development branch"),
    );
  }

  const platformRaw = envValue(env, "DISCOVER_E2E_PLATFORM_URL");
  const studioRaw = envValue(env, "DISCOVER_E2E_STUDIO_URL");
  const dbRaw = envValue(env, "DISCOVER_E2E_DATABASE_URL");
  const branchRaw = envValue(env, "DISCOVER_E2E_BRANCH");

  let platform: { url: URL; host: string } | null = null;
  let studio: { url: URL; host: string } | null = null;
  let database: { url: URL; host: string } | null = null;

  if (platformRaw !== null) {
    const parsed = parseHttpTarget(platformRaw, "DISCOVER_E2E_PLATFORM_URL");
    if (parsed.ok) platform = { url: parsed.url, host: parsed.host };
    else issues.push(parsed.issue);
  }
  if (studioRaw !== null) {
    const parsed = parseHttpTarget(studioRaw, "DISCOVER_E2E_STUDIO_URL");
    if (parsed.ok) studio = { url: parsed.url, host: parsed.host };
    else issues.push(parsed.issue);
  }
  if (dbRaw !== null) {
    const parsed = parseDatabaseTarget(dbRaw, "DISCOVER_E2E_DATABASE_URL");
    if (parsed.ok) database = { url: parsed.url, host: parsed.host };
    else issues.push(parsed.issue);
  }

  if (platform && studio && platform.url.origin === studio.url.origin) {
    issues.push(
      issue(
        "AMBIGUOUS_TARGET",
        "DISCOVER_E2E_STUDIO_URL",
        "platform and studio targets resolve to the same origin; refusing ambiguous targets",
      ),
    );
  }
  if (platform && database && platform.url.host === database.url.host) {
    issues.push(
      issue(
        "AMBIGUOUS_TARGET",
        "DISCOVER_E2E_DATABASE_URL",
        "database host equals the platform host; refusing ambiguous targets",
      ),
    );
  }
  if (studio && database && studio.url.host === database.url.host) {
    issues.push(
      issue(
        "AMBIGUOUS_TARGET",
        "DISCOVER_E2E_DATABASE_URL",
        "database host equals the studio host; refusing ambiguous targets",
      ),
    );
  }

  let branch: string | null = null;
  if (branchRaw !== null) {
    if (branchRaw !== branchRaw.toLowerCase() && branchRaw !== branchRaw.trim()) {
      // Whitespace around the branch is tolerated by envValue; mixed case is
      // still accepted but compared exactly to the allowlist below.
    }
    if (isForbiddenBranch(branchRaw)) {
      issues.push(
        issue("PRODUCTION_BRANCH", "DISCOVER_E2E_BRANCH", "refusing production or default database branch"),
      );
    } else {
      branch = branchRaw;
    }
    const allowBranch = envValue(env, "DISCOVER_E2E_ALLOW_DEV_BRANCH");
    if (allowBranch !== null && allowBranch !== branchRaw) {
      issues.push(
        issue(
          "AMBIGUOUS_TARGET",
          "DISCOVER_E2E_ALLOW_DEV_BRANCH",
          "does not match DISCOVER_E2E_BRANCH",
        ),
      );
    }
  }

  const runIdRaw = envValue(env, "DISCOVER_E2E_RUN_ID");
  let runId: string | null = null;
  if (runIdRaw !== null) {
    if (!validateRunId(runIdRaw)) {
      issues.push(
        issue("INVALID_TARGET", "DISCOVER_E2E_RUN_ID", "must match ^[a-z0-9][a-z0-9-]{2,40}$"),
      );
    } else {
      runId = runIdRaw;
    }
  }

  if (issues.length > 0 || !platform || !studio || !database || branch === null) {
    if (issues.length === 0) {
      issues.push(issue("MISSING_CONFIG", "DISCOVER_E2E", "incomplete integration configuration"));
    }
    return { ok: false, issues };
  }

  const resolvedRunId = runId ?? generateRunId();
  const config: IntegrationConfig = {
    platformUrl: platform.url.origin,
    platformOrigin: platform.url.origin,
    platformHost: platform.host,
    studioUrl: studio.url.origin,
    studioOrigin: studio.url.origin,
    studioHost: studio.host,
    databaseUrl: dbRaw as string,
    databaseHost: database.host,
    branch,
    runId: resolvedRunId,
    namespace: syntheticNamespace(resolvedRunId),
  };
  const token = envValue(env, "DISCOVER_E2E_STUDIO_API_TOKEN");
  if (token !== null) config.studioApiToken = token;
  return { ok: true, config };
}

/** Human-readable refusal message (env names and reasons only, no values). */
export function formatRefusal(issues: readonly GuardrailIssue[]): string {
  const lines = [
    "Integration mode refused (exit 2) before any write — see docs/discover-testing.md §7 guardrails:",
  ];
  for (const item of issues) {
    lines.push(`  - [${item.code}] ${item.field}: ${item.message}`);
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Preflight aggregation
// ---------------------------------------------------------------------------

export interface PreflightCheck {
  id: string;
  ok: boolean;
  detail: string;
}

export function evaluatePreflight(checks: readonly PreflightCheck[]): {
  ok: boolean;
  failed: string[];
} {
  const failed = checks.filter((c) => !c.ok).map((c) => c.id);
  return { ok: failed.length === 0, failed };
}

// ---------------------------------------------------------------------------
// Redaction — never log connection strings, tokens, cookies or secrets
// ---------------------------------------------------------------------------

const SECRET_FIELD_RE =
  /(token|secret|password|passwd|cookie|authorization|database_?url|connection_?string|dsn|session|credential|api[_-]?key)/i;

const URL_IN_TEXT_RE = /\b(?:postgres(?:ql)?|https?|wss?):\/\/[^\s"'<>]+/gi;

/** Strip userinfo, query and hash from a URL; keep origin + pathname. */
export function redactUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const hasUser = url.username !== "" || url.password !== "";
    const hasQuery = url.search !== "";
    const hasHash = url.hash !== "";
    const path = url.pathname === "/" ? "" : url.pathname;
    const suffix = hasUser || hasQuery || hasHash ? "[REDACTED]" : "";
    return `${url.protocol}//${url.host}${path}${suffix}`;
  } catch {
    return "[REDACTED_URL]";
  }
}

/** Remove secrets from a free-text string before it is logged or reported. */
export function redactSecretsInText(text: string, secrets: readonly string[] = []): string {
  let out = String(text);
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  out = out.replace(URL_IN_TEXT_RE, (match) => redactUrl(match));
  out = out.replace(
    /\b(cookie|set-cookie|authorization|proxy-authorization)\b(\s*[:=]\s*)[^\r\n]+/gi,
    (_m, name: string, sep: string) => `${name}${sep}[REDACTED]`,
  );
  out = out.replace(
    /\b(password|passwd|secret|token|api[_-]?key|session[_-]?token)\b(\s*[=:]\s*)[^\s&;,"']+/gi,
    (_m, name: string, sep: string) => `${name}${sep}[REDACTED]`,
  );
  return out;
}

/** Deep-copy a report value with secret fields and URL credentials redacted. */
export function sanitizeReportValue(value: unknown, secrets: readonly string[] = [], depth = 0): unknown {
  if (depth > 12) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactSecretsInText(value, secrets);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeReportValue(entry, secrets, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SECRET_FIELD_RE.test(key)) {
        out[key] = entry === undefined || entry === null ? entry : "[REDACTED]";
      } else {
        out[key] = sanitizeReportValue(entry, secrets, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

/** Return true when no provided secret or credential pattern appears in text. */
export function containsSecretLeak(text: string, secrets: readonly string[] = []): boolean {
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4 && text.includes(secret)) return true;
  }
  if (/\bpostgres(?:ql)?:\/\/[^/\s]+:[^@\s]+@/i.test(text)) return true;
  if (/\b(cookie|set-cookie|authorization)\s*[:=]\s*(?!\[REDACTED\])[^\s]/i.test(text)) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Retry + cleanup (try/finally in the integration runner)
// ---------------------------------------------------------------------------

export interface RetryOptions {
  attempts?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export type RetryOutcome<T> =
  | { ok: true; value: T; attempts: number }
  | { ok: false; error: string; attempts: number };

/** Run one async operation with bounded retries (backoff = attempt * delayMs). */
export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  opts: RetryOptions = {},
): Promise<RetryOutcome<T>> {
  const attempts = Math.max(1, Math.floor(opts.attempts ?? 3));
  const delayMs = Math.max(0, opts.delayMs ?? 250);
  const sleep = opts.sleep ?? defaultSleep;
  let lastError = "unknown error";
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const value = await operation(attempt);
      return { ok: true, value, attempts: attempt };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < attempts && delayMs > 0) await sleep(delayMs * attempt);
    }
  }
  return { ok: false, error: lastError, attempts };
}

export interface CleanupResult {
  ok: boolean;
  deleted: string[];
  residualIds: string[];
  errors: Array<{ id: string; message: string }>;
  attempts: number;
}

export interface CleanupOptions {
  resources: readonly string[];
  deleteOne: (id: string) => Promise<void>;
  verifyAbsent?: (id: string) => Promise<boolean>;
  attempts?: number;
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

/**
 * Delete every synthetic resource; retries transient failures; verifies
 * absence when a verifier is supplied; returns residual ids for the report.
 */
export async function runCleanup(opts: CleanupOptions): Promise<CleanupResult> {
  const attempts = Math.max(1, Math.floor(opts.attempts ?? 3));
  const delayMs = Math.max(0, opts.delayMs ?? 250);
  const sleep = opts.sleep ?? defaultSleep;
  const deleted: string[] = [];
  const residualIds: string[] = [];
  const errors: Array<{ id: string; message: string }> = [];

  for (const id of opts.resources) {
    let ok = false;
    let lastMessage = "unknown error";
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        await opts.deleteOne(id);
        if (opts.verifyAbsent) {
          const absent = await opts.verifyAbsent(id);
          if (!absent) throw new Error("resource is still present after delete");
        }
        ok = true;
        break;
      } catch (err) {
        lastMessage = err instanceof Error ? err.message : String(err);
        if (attempt < attempts && delayMs > 0) await sleep(delayMs * attempt);
      }
    }
    if (ok) {
      deleted.push(id);
    } else {
      residualIds.push(id);
      errors.push({ id, message: lastMessage });
    }
  }

  return { ok: residualIds.length === 0, deleted, residualIds, errors, attempts };
}

export interface IntegrationExitParts {
  refused?: boolean;
  preflightFailed?: boolean;
  failed?: number;
  cleanupOk?: boolean;
}

/** Cleanup failure overrides everything; refusal/preflight → 2; failures → 1. */
export function integrationExitCode(parts: IntegrationExitParts): number {
  if (parts.cleanupOk === false) return INTEGRATION_EXIT_CLEANUP_FAILED;
  if (parts.refused || parts.preflightFailed) return INTEGRATION_EXIT_REFUSED;
  if ((parts.failed ?? 0) > 0) return INTEGRATION_EXIT_JOURNEY_FAILED;
  return INTEGRATION_EXIT_OK;
}

/** Safe summary of the targets for reports/logs (no credentials, no query). */
export function describeTargets(config: IntegrationConfig): {
  platformHost: string;
  studioHost: string;
  databaseHost: string;
  branch: string;
  namespace: string;
  envNames: string[];
} {
  return {
    platformHost: config.platformHost,
    studioHost: config.studioHost,
    databaseHost: config.databaseHost,
    branch: config.branch,
    namespace: config.namespace,
    envNames: [
      ...REQUIRED_INTEGRATION_ENV,
      ...OPTIONAL_INTEGRATION_ENV.filter((name) => name !== "DISCOVER_E2E_STUDIO_API_TOKEN"),
    ],
  };
}
