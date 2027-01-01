// Unit tests for the Discover integration E2E guardrails (task 5.2, spec
// DX-17): env-only configuration with names only, production/ambiguous target
// refusal before any write, synthetic namespace, cleanup retry + failure
// reporting, exit codes, and no-secret log/report redaction.

import { describe, expect, it } from "vitest";
import {
  FORBIDDEN_BRANCH_NAMES,
  INTEGRATION_EXIT_CLEANUP_FAILED,
  INTEGRATION_EXIT_JOURNEY_FAILED,
  INTEGRATION_EXIT_OK,
  INTEGRATION_EXIT_REFUSED,
  OPTIONAL_INTEGRATION_ENV,
  REQUIRED_INTEGRATION_ENV,
  SYNTHETIC_NAMESPACE_PREFIX,
  classifyTargetHost,
  containsSecretLeak,
  describeTargets,
  evaluatePreflight,
  formatRefusal,
  generateRunId,
  integrationExitCode,
  isForbiddenBranch,
  isSyntheticName,
  redactSecretsInText,
  redactUrl,
  runCleanup,
  sanitizeReportValue,
  syntheticNamespace,
  syntheticSlug,
  validateIntegrationEnv,
  validateRunId,
  withRetry,
  type IntegrationEnv,
} from "./e2e-guardrails";

const SECRET_DB = "postgres://neondb_owner:super-secret-pw-123@ep-cool-dev-123.us-east-2.aws.neon.tech/neondb?sslmode=require";
const SECRET_TOKEN = "studio-admin-token-should-never-print";

function validEnv(overrides: IntegrationEnv = {}): IntegrationEnv {
  return {
    DISCOVER_E2E_PLATFORM_URL: "https://essexfr-platform-preview.acct.workers.dev",
    DISCOVER_E2E_STUDIO_URL: "https://essexfr-studio-preview.acct.workers.dev",
    DISCOVER_E2E_DATABASE_URL: SECRET_DB,
    DISCOVER_E2E_BRANCH: "feat/discover-integration-dev",
    DISCOVER_E2E_ALLOW_DEV: "1",
    DISCOVER_E2E_RUN_ID: "run-test-01",
    DISCOVER_E2E_STUDIO_API_TOKEN: SECRET_TOKEN,
    ...overrides,
  };
}

describe("validateIntegrationEnv — refusal before any write", () => {
  it("refuses an empty environment with every required env NAME and no values", () => {
    const result = validateIntegrationEnv({});
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const missing = result.issues.filter((i) => i.code === "MISSING_CONFIG").map((i) => i.field);
    for (const name of REQUIRED_INTEGRATION_ENV) {
      expect(missing).toContain(name);
    }
    const text = formatRefusal(result.issues);
    expect(text).toContain("exit 2");
    expect(text).toContain("DISCOVER_E2E_PLATFORM_URL");
    expect(text).toContain("before any write");
  });

  it("valid configuration returns ok with a synthetic namespace and no report secrets", () => {
    const result = validateIntegrationEnv(validEnv());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.config.namespace).toBe("synthetic-discover-run-test-01");
    expect(result.config.branch).toBe("feat/discover-integration-dev");
    expect(result.config.platformHost).toBe("essexfr-platform-preview.acct.workers.dev");
    expect(result.config.studioHost).toBe("essexfr-studio-preview.acct.workers.dev");
    const summary = describeTargets(result.config);
    expect(summary.namespace).toBe("synthetic-discover-run-test-01");
    expect(summary.envNames).toContain("DISCOVER_E2E_PLATFORM_URL");
    expect(JSON.stringify(summary)).not.toContain("super-secret");
    expect(JSON.stringify(summary)).not.toContain(SECRET_TOKEN);
    expect(summary.envNames).toEqual(
      expect.arrayContaining([...REQUIRED_INTEGRATION_ENV, "DISCOVER_E2E_RUN_ID"]),
    );
    for (const name of OPTIONAL_INTEGRATION_ENV) {
      expect(summary.envNames).not.toContain("DISCOVER_E2E_STUDIO_API_TOKEN");
      if (name !== "DISCOVER_E2E_STUDIO_API_TOKEN") expect(summary.envNames).toContain(name);
    }
  });

  it("requires explicit opt-in DISCOVER_E2E_ALLOW_DEV=1", () => {
    for (const value of ["", "0", "true", "yes", "2"]) {
      const result = validateIntegrationEnv(validEnv({ DISCOVER_E2E_ALLOW_DEV: value }));
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.issues.some((i) => i.code === "NOT_OPTED_IN" || i.code === "MISSING_CONFIG")).toBe(true);
    }
  });

  it("refuses production platform/studio hosts (apex, www and non-preview subdomains)", () => {
    for (const url of [
      "https://essexfr.org",
      "https://www.essexfr.org/community",
      "https://api.essexfr.org",
      "https://studio.essexfr.org",
      "http://essexfr.org:8787",
    ]) {
      const result = validateIntegrationEnv(validEnv({ DISCOVER_E2E_PLATFORM_URL: url }));
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.issues.map((i) => i.code)).toContain("PRODUCTION_TARGET");
    }
    const studioProd = validateIntegrationEnv(
      validEnv({ DISCOVER_E2E_STUDIO_URL: "https://studio.essexfr.org" }),
    );
    expect(studioProd.ok).toBe(false);
    if (!studioProd.ok) expect(studioProd.issues.map((i) => i.code)).toContain("PRODUCTION_TARGET");
  });

  it("allows clearly preview/dev-labelled hosts and loopback, refuses ambiguous hosts", () => {
    for (const host of [
      "essexfr-platform-preview.acct.workers.dev",
      "essexfr-studio-preview.acct.workers.dev",
      "preview.essexfr.org",
      "platform-dev.example.com",
      "localhost",
      "127.0.0.1",
    ]) {
      expect(classifyTargetHost(host, "test").ok).toBe(true);
    }
    for (const host of ["example.com", "workers.dev", "10.0.0.5", "prod.example.com", "main.essexfr.org"]) {
      const res = classifyTargetHost(host, "test");
      expect(res.ok).toBe(false);
    }
  });

  it("refuses same-origin platform and studio targets (ambiguous)", () => {
    const result = validateIntegrationEnv(
      validEnv({
        DISCOVER_E2E_PLATFORM_URL: "https://essexfr-platform-preview.acct.workers.dev",
        DISCOVER_E2E_STUDIO_URL: "https://essexfr-platform-preview.acct.workers.dev",
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.issues.map((i) => i.code)).toContain("AMBIGUOUS_TARGET");
  });

  it("refuses URLs with embedded credentials and non-http schemes", () => {
    const creds = validateIntegrationEnv(
      validEnv({ DISCOVER_E2E_PLATFORM_URL: "https://user:password@essexfr-platform-preview.acct.workers.dev" }),
    );
    expect(creds.ok).toBe(false);
    if (!creds.ok) {
      expect(creds.issues.map((i) => i.code)).toContain("INVALID_TARGET");
      const text = formatRefusal(creds.issues);
      expect(text).not.toContain("password");
    }
    const scheme = validateIntegrationEnv(validEnv({ DISCOVER_E2E_STUDIO_URL: "ftp://preview.example.com" }));
    expect(scheme.ok).toBe(false);
  });

  it("refuses production/default database branches and non-postgres or non-Neon database URLs", () => {
    for (const name of FORBIDDEN_BRANCH_NAMES) {
      expect(isForbiddenBranch(name)).toBe(true);
      expect(isForbiddenBranch(name.toUpperCase())).toBe(true);
      const result = validateIntegrationEnv(validEnv({ DISCOVER_E2E_BRANCH: name }));
      expect(result.ok).toBe(false);
    }
    expect(isForbiddenBranch("production-copy")).toBe(true);
    expect(isForbiddenBranch("feat/main")).toBe(true);
    expect(isForbiddenBranch("feat/discover-dev")).toBe(false);

    const badScheme = validateIntegrationEnv(
      validEnv({ DISCOVER_E2E_DATABASE_URL: "mysql://user:pw@db.example.com/neondb" }),
    );
    expect(badScheme.ok).toBe(false);
    if (!badScheme.ok) expect(badScheme.issues.map((i) => i.code)).toContain("INVALID_TARGET");

    const ambiguousDb = validateIntegrationEnv(
      validEnv({ DISCOVER_E2E_DATABASE_URL: "postgres://user:pw@db.example.com/neondb" }),
    );
    expect(ambiguousDb.ok).toBe(false);
    if (!ambiguousDb.ok) expect(ambiguousDb.issues.map((i) => i.code)).toContain("AMBIGUOUS_TARGET");

    const prodDb = validateIntegrationEnv(
      validEnv({ DISCOVER_E2E_DATABASE_URL: "postgres://user:pw@db.essexfr.org/neondb" }),
    );
    expect(prodDb.ok).toBe(false);
    if (!prodDb.ok) expect(prodDb.issues.map((i) => i.code)).toContain("PRODUCTION_TARGET");

    const missingBranch = validateIntegrationEnv(validEnv({ DISCOVER_E2E_BRANCH: "   " }));
    expect(missingBranch.ok).toBe(false);
  });

  it("refuses mismatched explicit allow-dev branch and invalid run ids", () => {
    const mismatch = validateIntegrationEnv(
      validEnv({ DISCOVER_E2E_ALLOW_DEV_BRANCH: "other-branch" }),
    );
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) expect(mismatch.issues.map((i) => i.code)).toContain("AMBIGUOUS_TARGET");

    const match = validateIntegrationEnv(
      validEnv({ DISCOVER_E2E_ALLOW_DEV_BRANCH: "feat/discover-integration-dev" }),
    );
    expect(match.ok).toBe(true);

    const badRun = validateIntegrationEnv(validEnv({ DISCOVER_E2E_RUN_ID: "BAD RUN ID!" }));
    expect(badRun.ok).toBe(false);
    if (!badRun.ok) expect(badRun.issues.map((i) => i.code)).toContain("INVALID_TARGET");
  });
});

describe("synthetic namespace helpers", () => {
  it("builds synthetic-discover-<run-id> names and rejects invalid run ids", () => {
    expect(syntheticNamespace("abc-123")).toBe(`${SYNTHETIC_NAMESPACE_PREFIX}abc-123`);
    expect(isSyntheticName("synthetic-discover-abc-123-slug", "abc-123")).toBe(true);
    expect(isSyntheticName("real-article", "abc-123")).toBe(false);
    expect(syntheticSlug("abc-123", "Public Article!")).toBe("synthetic-discover-abc-123-public-article");
    expect(() => syntheticNamespace("Bad_Id")).toThrow();
    for (const bad of ["", "ab", "A-b", "has space", "-leading", "x".repeat(42)]) {
      expect(validateRunId(bad)).toBe(false);
    }
    expect(validateRunId(generateRunId(1700000000000, 0.5))).toBe(true);
    expect(validateRunId(generateRunId(1700000000000, 0.5))).toBe(true);
  });
});

describe("redaction — no connection string, token or cookie in logs or reports", () => {
  it("redacts postgres URLs, cookie/authorization headers and named secrets", () => {
    const raw = `db=${SECRET_DB}\ncookie: session=abc123xyz\nauthorization: Bearer ${SECRET_TOKEN}\npassword=hunter2`;
    const cleaned = redactSecretsInText(raw, [SECRET_DB, SECRET_TOKEN, "abc123xyz", "hunter2"]);
    expect(cleaned).not.toContain("super-secret-pw-123");
    expect(cleaned).not.toContain(SECRET_TOKEN);
    expect(cleaned).not.toContain("abc123xyz");
    expect(cleaned).not.toContain("hunter2");
    expect(containsSecretLeak(cleaned, [SECRET_DB, SECRET_TOKEN, "abc123xyz", "hunter2"])).toBe(false);
    expect(containsSecretLeak(raw, [SECRET_DB, SECRET_TOKEN])).toBe(true);
  });

  it("redactUrl keeps origin/path only and strips credentials/query", () => {
    const redacted = redactUrl(SECRET_DB);
    expect(redacted).toBe("postgres://ep-cool-dev-123.us-east-2.aws.neon.tech/neondb[REDACTED]");
    expect(redacted).not.toContain("super-secret");
    expect(redactUrl("not a url")).toBe("[REDACTED_URL]");
  });

  it("sanitizeReportValue redacts secret keys recursively and never mutates the input", () => {
    const report = {
      status: "failed",
      config: {
        databaseUrl: SECRET_DB,
        cookie: "session=abc",
        authorization: `Bearer ${SECRET_TOKEN}`,
        platformHost: "essexfr-platform-preview.acct.workers.dev",
      },
      errors: [`connect failed for ${SECRET_DB} with token ${SECRET_TOKEN}`],
      cleanup: { residualIds: ["synthetic-discover-run-test-01-public"] },
    };
    const safe = sanitizeReportValue(report, [SECRET_DB, SECRET_TOKEN, "abc"]);
    const text = JSON.stringify(safe);
    expect(text).not.toContain("super-secret");
    expect(text).not.toContain(SECRET_TOKEN);
    expect(text).not.toContain("session=abc");
    expect(text).toContain("essexfr-platform-preview.acct.workers.dev");
    expect(text).toContain("synthetic-discover-run-test-01-public");
    expect(containsSecretLeak(text, [SECRET_DB, SECRET_TOKEN, "abc"])).toBe(false);
    expect(report.config.databaseUrl).toBe(SECRET_DB);
  });
});

describe("cleanup retry, failure reporting and exit codes", () => {
  it("withRetry retries transient failures and reports attempts", async () => {
    let calls = 0;
    const ok = await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error("transient");
        return "done";
      },
      { attempts: 3, delayMs: 0 },
    );
    expect(ok).toEqual({ ok: true, value: "done", attempts: 3 });
    const failed = await withRetry(
      async () => {
        throw new Error("still broken");
      },
      { attempts: 2, delayMs: 0 },
    );
    expect(failed.ok).toBe(false);
    if (!failed.ok) {
      expect(failed.attempts).toBe(2);
      expect(failed.error).toContain("still broken");
    }
  });

  it("runCleanup deletes all resources, retries transient failures and verifies absence", async () => {
    const resources = ["a", "b", "c"];
    const attemptsById: Record<string, number> = {};
    const result = await runCleanup({
      resources,
      attempts: 3,
      delayMs: 0,
      sleep: async () => {},
      deleteOne: async (id) => {
        attemptsById[id] = (attemptsById[id] ?? 0) + 1;
        if (id === "b" && attemptsById[id] === 1) throw new Error("503 transient");
      },
      verifyAbsent: async () => true,
    });
    expect(result.ok).toBe(true);
    expect(result.deleted).toEqual(resources);
    expect(result.residualIds).toEqual([]);
    expect(attemptsById).toEqual({ a: 1, b: 2, c: 1 });
  });

  it("runCleanup reports residual ids and fails when a resource cannot be removed", async () => {
    const result = await runCleanup({
      resources: ["a", "b", "c"],
      attempts: 3,
      delayMs: 0,
      sleep: async () => {},
      deleteOne: async (id) => {
        if (id === "b") throw new Error("permanent 500");
      },
      verifyAbsent: async () => true,
    });
    expect(result.ok).toBe(false);
    expect(result.deleted).toEqual(["a", "c"]);
    expect(result.residualIds).toEqual(["b"]);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.id).toBe("b");
    expect(integrationExitCode({ cleanupOk: result.ok })).toBe(INTEGRATION_EXIT_CLEANUP_FAILED);
    expect(integrationExitCode({ cleanupOk: result.ok })).not.toBe(0);
  });

  it("runCleanup treats a resource that is still present after delete as a failure", async () => {
    const result = await runCleanup({
      resources: ["a"],
      attempts: 2,
      delayMs: 0,
      sleep: async () => {},
      deleteOne: async () => {},
      verifyAbsent: async () => false,
    });
    expect(result.ok).toBe(false);
    expect(result.residualIds).toEqual(["a"]);
  });

  it("integrationExitCode maps refusal/preflight→2, journey failure→1, cleanup failure→4, success→0", () => {
    expect(integrationExitCode({})).toBe(INTEGRATION_EXIT_OK);
    expect(integrationExitCode({ failed: 0, cleanupOk: true })).toBe(INTEGRATION_EXIT_OK);
    expect(integrationExitCode({ failed: 1 })).toBe(INTEGRATION_EXIT_JOURNEY_FAILED);
    expect(integrationExitCode({ refused: true })).toBe(INTEGRATION_EXIT_REFUSED);
    expect(integrationExitCode({ preflightFailed: true })).toBe(INTEGRATION_EXIT_REFUSED);
    expect(integrationExitCode({ failed: 1, cleanupOk: false })).toBe(INTEGRATION_EXIT_CLEANUP_FAILED);
    expect(integrationExitCode({ preflightFailed: true, cleanupOk: false })).toBe(
      INTEGRATION_EXIT_CLEANUP_FAILED,
    );
  });

  it("evaluatePreflight aggregates check failures", () => {
    const ok = evaluatePreflight([
      { id: "platform-health", ok: true, detail: "200" },
      { id: "studio-health", ok: true, detail: "200" },
    ]);
    expect(ok).toEqual({ ok: true, failed: [] });
    const bad = evaluatePreflight([
      { id: "platform-health", ok: true, detail: "200" },
      { id: "branch-identity", ok: false, detail: "mismatch" },
    ]);
    expect(bad).toEqual({ ok: false, failed: ["branch-identity"] });
  });
});
