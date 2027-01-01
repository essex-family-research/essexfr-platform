/**
 * Discover integration E2E harness (task 5.2, spec DX-17, design D9).
 *
 * Drives the REAL platform Worker, the REAL editorial-studio Worker (preview)
 * and an allowed Neon DEVELOPMENT branch seeded through the studio API with a
 * synthetic corpus, exercises guest/member/recipient/outsider journeys and
 * cleans up in `finally` with retry.
 *
 * STATUS: BLOCKED / NOT RUNNABLE in the Agent 4 environment:
 *   - the studio companion PR (internal `/api/internal/e2e/*` seeding API and
 *     the session-bound contract extension) is owned by Studio-R2 and has not
 *     merged / its head SHA is not recorded yet (docs/discover-query-contract.md
 *     §13);
 *   - no Neon development branch credentials are provided.
 * Running without explicit configuration refuses cleanly BEFORE any network
 * write with exit code 2 (docs/discover-testing.md §7 guardrails).
 *
 * Guardrails are implemented as pure functions in
 * `src/discovery/e2e-guardrails.ts` (unit-tested by
 * `src/discovery/e2e-guardrails.test.ts`): env-only configuration (names,
 * never values), refusal of production hosts/branches and ambiguous targets,
 * read-only preflight, synthetic namespace `synthetic-discover-<run-id>`,
 * cleanup in finally with retry, non-zero exit + residual ids on cleanup
 * failure, and redaction of connection strings/secrets/cookies from logs and
 * the JSON report.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  INTEGRATION_EXIT_CLEANUP_FAILED,
  INTEGRATION_EXIT_JOURNEY_FAILED,
  INTEGRATION_EXIT_OK,
  INTEGRATION_EXIT_REFUSED,
  REQUIRED_INTEGRATION_ENV,
  OPTIONAL_INTEGRATION_ENV,
  describeTargets,
  evaluatePreflight,
  formatRefusal,
  integrationExitCode,
  redactSecretsInText,
  runCleanup,
  sanitizeReportValue,
  syntheticSlug,
  validateIntegrationEnv,
  withRetry,
} from "../../src/discovery/e2e-guardrails.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const EVIDENCE_DIR = path.resolve(HERE, "..", "..", "docs", "evidence", "discover-v2");

export const INTEGRATION_ENV_NAMES = {
  required: REQUIRED_INTEGRATION_ENV,
  optional: OPTIONAL_INTEGRATION_ENV,
};

export class PreflightError extends Error {
  constructor(message) {
    super(message);
    this.name = "PreflightError";
  }
}

class JourneyRecorder {
  constructor() {
    this.items = [];
    this.failed = 0;
  }
  async check(id, fn) {
    try {
      const detail = await fn();
      this.items.push({ id, ok: true, detail: detail ?? null });
      return true;
    } catch (err) {
      this.failed += 1;
      this.items.push({
        id,
        ok: false,
        detail: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }
  expect(condition, message) {
    if (!condition) throw new Error(message);
  }
}

function writeReport(reportDir, report, secrets) {
  try {
    fs.mkdirSync(reportDir, { recursive: true });
    const safe = sanitizeReportValue(report, secrets);
    fs.writeFileSync(path.join(reportDir, "integration-e2e-report.json"), `${JSON.stringify(safe, null, 2)}\n`);
  } catch (err) {
    // Reporting is best effort; never block a refusal or cleanup failure exit.
    console.error(`[integration] could not write report: ${redactSecretsInText(String(err?.message ?? err), secrets)}`);
  }
}

async function requestJson(fetchImpl, url, options = {}) {
  const res = await fetchImpl(url, {
    ...options,
    headers: {
      accept: "application/json",
      ...(options.headers ?? {}),
    },
  });
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: res.status, body, headers: res.headers };
}

function authHeaders(config) {
  return config.studioApiToken ? { authorization: `Bearer ${config.studioApiToken}` } : {};
}

function cookieHeader(session) {
  return session?.cookie ? { cookie: session.cookie } : {};
}

/**
 * Read-only preflight: confirm health, contract shape, studio branch identity
 * (must equal the allowlisted dev branch) and that the synthetic namespace is
 * free. Any failure aborts before seeding.
 */
export async function runPreflight(config, fetchImpl = fetch) {
  const checks = [];
  const add = (id, ok, detail) => checks.push({ id, ok, detail });

  try {
    const platformHealth = await requestJson(fetchImpl, `${config.platformUrl}/health`);
    add("platform-health", platformHealth.status === 200, `status ${platformHealth.status}`);
  } catch (err) {
    add("platform-health", false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  try {
    const studioHealth = await requestJson(fetchImpl, `${config.studioUrl}/health`);
    add("studio-health", studioHealth.status === 200, `status ${studioHealth.status}`);
  } catch (err) {
    add("studio-health", false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  try {
    const probe = await requestJson(fetchImpl, `${config.platformUrl}/api/public/discover?limit=1`);
    const body = probe.body;
    const ok =
      probe.status === 200 &&
      body !== null &&
      Array.isArray(body.items) &&
      typeof body.total === "number" &&
      Array.isArray(body.facets);
    add(
      "public-discover-contract",
      ok,
      ok ? `total ${body.total}, ${body.facets.length} facets` : `unexpected status ${probe.status} or body shape`,
    );
  } catch (err) {
    add("public-discover-contract", false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  try {
    const identity = await requestJson(fetchImpl, `${config.studioUrl}/api/internal/e2e/branch`, {
      headers: authHeaders(config),
    });
    const branch = identity.body?.branch;
    const ok = identity.status === 200 && typeof branch === "string" && branch === config.branch;
    add(
      "db-branch-identity",
      ok,
      identity.status === 404
        ? "studio branch-identity endpoint unavailable (studio companion PR pending)"
        : ok
          ? `branch ${config.branch} confirmed`
          : `branch mismatch or error status ${identity.status}`,
    );
  } catch (err) {
    add("db-branch-identity", false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  try {
    const existing = await requestJson(
      fetchImpl,
      `${config.studioUrl}/api/internal/e2e/synthetic?namespace=${encodeURIComponent(config.namespace)}`,
      { headers: authHeaders(config) },
    );
    const resources = existing.body?.resources;
    const ok = existing.status === 200 && Array.isArray(resources) && resources.length === 0;
    add(
      "namespace-free",
      ok,
      existing.status === 404
        ? "studio synthetic namespace endpoint unavailable (studio companion PR pending)"
        : ok
          ? "namespace is free"
          : `namespace not free or unexpected status ${existing.status}`,
    );
  } catch (err) {
    add("namespace-free", false, `request failed: ${err instanceof Error ? err.message : String(err)}`);
  }

  const outcome = evaluatePreflight(checks);
  if (!outcome.ok) {
    throw new PreflightError(`preflight failed: ${outcome.failed.join(", ")}`);
  }
  return checks;
}

/** Synthetic corpus seeded under `synthetic-discover-<run-id>` slugs. */
export function syntheticCorpus(config) {
  const slug = (label) => syntheticSlug(config.runId, label);
  const token = config.namespace;
  return {
    token,
    articles: [
      { key: "public", slug: slug("public"), visibility: "PUBLIC", featured: false, token },
      { key: "featured", slug: slug("featured"), visibility: "PUBLIC", featured: true, token },
      { key: "privateDraft", slug: slug("private"), visibility: "PRIVATE", featured: false, token },
      { key: "revoked", slug: slug("revoked"), visibility: "REVOKED", featured: false, token },
      { key: "sharedRecipient", slug: slug("shared-recipient"), visibility: "SHARED", sharedWith: "recipient", token },
      { key: "sharedOther", slug: slug("shared-other"), visibility: "SHARED", sharedWith: "outsider", token },
    ],
  };
}

async function seedCorpus(config, fetchImpl, headers) {
  const corpus = syntheticCorpus(config);
  const res = await requestJson(fetchImpl, `${config.studioUrl}/api/internal/e2e/synthetic/seed`, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ namespace: config.namespace, corpus }),
  });
  if (res.status !== 200 && res.status !== 201) {
    throw new Error(`studio seed failed with status ${res.status} (studio companion PR pending?)`);
  }
  const resources = Array.isArray(res.body?.resources) ? res.body.resources : [];
  const sessions = res.body?.sessions ?? {};
  const byKey = new Map(resources.map((r) => [r.key, r]));
  return { corpus, resources, sessions, byKey };
}

function slugsOf(body) {
  return Array.isArray(body?.items) ? body.items.map((item) => item.slug) : [];
}

/**
 * Guest / member (owner) / recipient / outsider journeys against the seeded
 * corpus: public/shared/private/revoked visibility, totals/facets, cursor
 * isolation across sessions and article access.
 */
export async function runJourneys(config, seeded, fetchImpl, headers, recorder) {
  const { corpus, sessions, byKey } = seeded;
  const token = corpus.token;
  const slugFor = (key) => byKey.get(key)?.slug ?? syntheticCorpus(config).articles.find((a) => a.key === key).slug;
  const publicKeys = ["public", "featured"];
  const ownerKeys = ["public", "featured", "sharedRecipient", "sharedOther"];
  const recipientKeys = ["public", "featured", "sharedRecipient"];
  const outsiderKeys = publicKeys;

  const discover = async (path, cookie, extra = "") => {
    const res = await requestJson(
      fetchImpl,
      `${config.platformUrl}${path}?q=${encodeURIComponent(token)}&limit=24${extra}`,
      { headers: cookie ? cookieHeader(cookie) : {} },
    );
    return res;
  };
  const expectSlugs = (label, body, keys) => {
    const got = slugsOf(body).sort();
    const want = keys.map(slugFor).sort();
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      throw new Error(`${label}: expected [${want.join(", ")}], got [${got.join(", ")}]`);
    }
  };

  await recorder.check("guest-feed-public-only", async () => {
    const res = await discover("/api/public/discover", null);
    recorder.expect(res.status === 200, `status ${res.status}`);
    recorder.expect(res.body?.total === publicKeys.length, `total ${res.body?.total}, expected ${publicKeys.length}`);
    expectSlugs("guest", res.body, publicKeys);
    for (const hidden of ["privateDraft", "revoked", "sharedRecipient", "sharedOther"]) {
      recorder.expect(!slugsOf(res.body).includes(slugFor(hidden)), `${hidden} leaked to guest feed`);
    }
    // Facet counts never include private/revoked/shared rows.
    for (const facet of res.body?.facets ?? []) {
      recorder.expect(facet.count <= publicKeys.length, `facet ${facet.kind}:${facet.slug} count ${facet.count}`);
    }
    return "guest sees public + featured only; totals/facets exclude private/revoked/shared";
  });

  await recorder.check("owner-feed-public-and-own-shares", async () => {
    const res = await discover("/api/discover", sessions.owner);
    recorder.expect(res.status === 200, `status ${res.status}`);
    recorder.expect(res.body?.total === ownerKeys.length, `total ${res.body?.total}, expected ${ownerKeys.length}`);
    expectSlugs("owner", res.body, ownerKeys);
    for (const hidden of ["privateDraft", "revoked"]) {
      recorder.expect(!slugsOf(res.body).includes(slugFor(hidden)), `${hidden} leaked to owner feed`);
    }
    return "owner sees public + own shares; private/revoked absent";
  });

  await recorder.check("recipient-shared-with-me-only", async () => {
    const res = await discover("/api/discover", sessions.recipient);
    recorder.expect(res.status === 200, `status ${res.status}`);
    recorder.expect(
      res.body?.total === recipientKeys.length,
      `total ${res.body?.total}, expected ${recipientKeys.length}`,
    );
    expectSlugs("recipient", res.body, recipientKeys);
    recorder.expect(!slugsOf(res.body).includes(slugFor("sharedOther")), "another member's share leaked to recipient");
    recorder.expect(!slugsOf(res.body).includes(slugFor("privateDraft")), "private draft leaked to recipient");
    recorder.expect(!slugsOf(res.body).includes(slugFor("revoked")), "revoked article leaked to recipient");
    return "recipient sees public + shared-with-me only";
  });

  await recorder.check("outsider-cannot-see-shares", async () => {
    const res = await discover("/api/discover", sessions.outsider);
    recorder.expect(res.status === 200, `status ${res.status}`);
    recorder.expect(res.body?.total === outsiderKeys.length, `total ${res.body?.total}, expected ${outsiderKeys.length}`);
    expectSlugs("outsider", res.body, outsiderKeys);
    return "outsider sees public only";
  });

  await recorder.check("member-total-differs-from-public", async () => {
    const pub = await discover("/api/public/discover", null);
    const recipient = await discover("/api/discover", sessions.recipient);
    recorder.expect(pub.body?.total === 2, `public total ${pub.body?.total}, expected 2`);
    recorder.expect(recipient.body?.total === 3, `recipient total ${recipient.body?.total}, expected 3`);
    return "public total 2 vs recipient total 3";
  });

  await recorder.check("cursor-isolation-across-sessions-and-endpoints", async () => {
    const ownerPage = await requestJson(
      fetchImpl,
      `${config.platformUrl}/api/discover?q=${encodeURIComponent(token)}&limit=1`,
      { headers: cookieHeader(sessions.owner) },
    );
    const ownerCursor = ownerPage.body?.nextCursor;
    recorder.expect(typeof ownerCursor === "string" && ownerCursor.length > 0, "owner cursor missing");
    const crossSession = await requestJson(
      fetchImpl,
      `${config.platformUrl}/api/discover?q=${encodeURIComponent(token)}&limit=1&cursor=${encodeURIComponent(ownerCursor)}`,
      { headers: cookieHeader(sessions.recipient) },
    );
    recorder.expect(
      crossSession.status === 400 && crossSession.body?.error?.code === "invalid_cursor",
      `recipient replaying owner cursor expected 400 invalid_cursor, got ${crossSession.status}`,
    );
    const crossPublic = await requestJson(
      fetchImpl,
      `${config.platformUrl}/api/public/discover?q=${encodeURIComponent(token)}&limit=1&cursor=${encodeURIComponent(ownerCursor)}`,
    );
    recorder.expect(
      crossPublic.status === 400,
      `public endpoint replaying member cursor expected 400, got ${crossPublic.status}`,
    );
    const publicPage = await requestJson(
      fetchImpl,
      `${config.platformUrl}/api/public/discover?q=${encodeURIComponent(token)}&limit=1`,
    );
    const publicCursor = publicPage.body?.nextCursor;
    recorder.expect(typeof publicCursor === "string" && publicCursor.length > 0, "public cursor missing");
    const publicOnMember = await requestJson(
      fetchImpl,
      `${config.platformUrl}/api/discover?q=${encodeURIComponent(token)}&limit=1&cursor=${encodeURIComponent(publicCursor)}`,
      { headers: cookieHeader(sessions.owner) },
    );
    recorder.expect(
      publicOnMember.status === 400 && publicOnMember.body?.error?.code === "invalid_cursor",
      `member endpoint replaying public cursor expected 400 invalid_cursor, got ${publicOnMember.status}`,
    );
    return "owner↔recipient↔public cursor replay all 400 invalid_cursor";
  });

  await recorder.check("article-access-visibility", async () => {
    const page = async (key, cookie) => {
      const res = await fetchImpl(`${config.platformUrl}/community/${encodeURIComponent(slugFor(key))}`, {
        headers: cookie ? cookieHeader(cookie) : {},
        redirect: "manual",
      });
      return res.status;
    };
    recorder.expect((await page("public", null)) === 200, "public article should be 200 for guests");
    recorder.expect((await page("privateDraft", null)) === 404, "private draft should be 404 for guests");
    recorder.expect((await page("revoked", null)) === 404, "revoked article should be 404 for guests");
    recorder.expect((await page("sharedRecipient", null)) === 404, "shared article should be 404 for guests");
    recorder.expect((await page("sharedRecipient", sessions.recipient)) === 200, "recipient should read shared article");
    recorder.expect((await page("sharedRecipient", sessions.owner)) === 200, "owner should read shared article");
    recorder.expect((await page("sharedRecipient", sessions.outsider)) === 404, "outsider must not read shared article");
    recorder.expect((await page("privateDraft", sessions.owner)) === 404, "private draft must not be readable");
    recorder.expect((await page("revoked", sessions.recipient)) === 404, "revoked article must not be readable");
    return "public 200; shared recipient/owner 200; outsider/guest 404; private/revoked 404";
  });
}

async function cleanupCorpus(config, seeded, fetchImpl, headers) {
  const resources = Array.isArray(seeded?.resources) ? seeded.resources : [];
  const ids = new Set(resources.map((r) => r.id).filter((id) => typeof id === "string" && id.length > 0));
  // Also sweep the synthetic namespace in case seeding failed mid-way and
  // returned no resource list: only namespaced rows can be listed/deleted.
  try {
    const listed = await requestJson(
      fetchImpl,
      `${config.studioUrl}/api/internal/e2e/synthetic?namespace=${encodeURIComponent(config.namespace)}`,
      { headers },
    );
    for (const resource of listed.body?.resources ?? []) {
      if (typeof resource?.id === "string" && resource.id.length > 0) ids.add(resource.id);
    }
  } catch {
    /* best-effort namespace sweep; seeded ids are still cleaned up below */
  }
  return runCleanup({
    resources: [...ids],
    attempts: 3,
    delayMs: 500,
    deleteOne: async (id) => {
      const res = await requestJson(
        fetchImpl,
        `${config.studioUrl}/api/internal/e2e/synthetic/${encodeURIComponent(id)}`,
        { method: "DELETE", headers },
      );
      if (res.status !== 200 && res.status !== 204 && res.status !== 404) {
        throw new Error(`delete ${id} failed with status ${res.status}`);
      }
    },
    verifyAbsent: async (id) => {
      const res = await requestJson(
        fetchImpl,
        `${config.studioUrl}/api/internal/e2e/synthetic/${encodeURIComponent(id)}`,
        { headers },
      );
      return res.status === 404;
    },
  });
}

export async function runIntegrationMode(options = {}) {
  const env = options.env ?? process.env;
  const fetchImpl = options.fetchImpl ?? fetch;
  const log = options.log ?? console;
  const reportDir = options.reportDir ?? EVIDENCE_DIR;
  const startedAt = new Date().toISOString();

  const validation = validateIntegrationEnv(env);
  if (!validation.ok) {
    const message = formatRefusal(validation.issues);
    log.error(message);
    const report = {
      generatedAt: startedAt,
      mode: "integration",
      status: "refused",
      exitCode: INTEGRATION_EXIT_REFUSED,
      reason: "guardrails-refused-before-write",
      issues: validation.issues.map((i) => ({ code: i.code, field: i.field, message: i.message })),
      requiredEnvNames: [...REQUIRED_INTEGRATION_ENV],
      optionalEnvNames: [...OPTIONAL_INTEGRATION_ENV],
      docs: "docs/discover-testing.md#7-integration-e2e-architecture-and-guardrails-task-52",
    };
    writeReport(reportDir, report, []);
    return { exitCode: INTEGRATION_EXIT_REFUSED, report };
  }

  const config = validation.config;
  const secrets = [config.databaseUrl, config.studioApiToken ?? ""].filter(Boolean);
  const targets = describeTargets(config);
  const report = {
    generatedAt: startedAt,
    mode: "integration",
    status: "running",
    namespace: config.namespace,
    runId: config.runId,
    branch: config.branch,
    targets,
    preflight: null,
    journeys: [],
    cleanup: null,
    error: null,
    exitCode: null,
  };

  let seeded = null;
  let recorder = new JourneyRecorder();
  let preflightFailed = false;
  let journeyFailed = 0;
  let cleanup = { ok: true, deleted: [], residualIds: [], errors: [], attempts: 0 };

  try {
    try {
      report.preflight = await runPreflight(config, fetchImpl);
    } catch (err) {
      preflightFailed = true;
      report.error = redactSecretsInText(err instanceof Error ? err.message : String(err), secrets);
      throw err;
    }

    const headers = authHeaders(config);
    const seedOutcome = await withRetry(() => seedCorpus(config, fetchImpl, headers), {
      attempts: 2,
      delayMs: 500,
    });
    if (!seedOutcome.ok) throw new Error(`seed failed: ${seedOutcome.error}`);
    seeded = seedOutcome.value;

    for (const session of Object.values(seeded.sessions ?? {})) {
      if (typeof session?.cookie === "string" && session.cookie.length > 0) secrets.push(session.cookie);
      if (typeof session?.token === "string" && session.token.length > 0) secrets.push(session.token);
    }

    await runJourneys(config, seeded, fetchImpl, headers, recorder);
    journeyFailed = recorder.failed;
  } catch (err) {
    journeyFailed = Math.max(recorder.failed, 1);
    if (!report.error) {
      report.error = redactSecretsInText(err instanceof Error ? err.message : String(err), secrets);
    }
  } finally {
    try {
      cleanup = await cleanupCorpus(config, seeded, fetchImpl, headersForCleanup(config));
    } catch (err) {
      cleanup = {
        ok: false,
        deleted: [],
        residualIds: seeded?.resources?.map((r) => r.id) ?? [],
        errors: [{ id: "*", message: redactSecretsInText(err instanceof Error ? err.message : String(err), secrets) }],
        attempts: 1,
      };
    }
    report.cleanup = cleanup;
    report.journeys = recorder.items;
    report.exitCode = integrationExitCode({
      preflightFailed,
      failed: journeyFailed,
      cleanupOk: cleanup.ok,
    });
    report.status =
      report.exitCode === INTEGRATION_EXIT_OK
        ? "passed"
        : report.exitCode === INTEGRATION_EXIT_CLEANUP_FAILED
          ? "cleanup-failed"
          : report.exitCode === INTEGRATION_EXIT_REFUSED
            ? "preflight-failed"
            : "failed";
    report.completedAt = new Date().toISOString();
    writeReport(reportDir, report, secrets);

    if (!cleanup.ok) {
      log.error(
        `[integration] CLEANUP FAILED (exit ${INTEGRATION_EXIT_CLEANUP_FAILED}): residual ids ${cleanup.residualIds.join(", ") || "(unknown)"} in namespace ${config.namespace}`,
      );
    }
    for (const journey of recorder.items) {
      log.log(`[${journey.ok ? "PASS" : "FAIL"}] ${journey.id}${journey.detail ? ` — ${journey.detail}` : ""}`);
    }
    log.log(
      `Integration summary: exit ${report.exitCode}, ${recorder.items.filter((j) => j.ok).length} journeys passed, ${recorder.failed} failed, cleanup ${cleanup.ok ? "ok" : "FAILED"}`,
    );
  }

  return { exitCode: report.exitCode, report };
}

function headersForCleanup(config) {
  return authHeaders(config);
}

/** CLI refusal / run entry used by `tools/e2e-discover.mjs`. */
export async function runIntegrationCli(args = {}, env = process.env) {
  const result = await runIntegrationMode({
    env,
    reportDir: args.reportDir,
  });
  if (result.exitCode === INTEGRATION_EXIT_REFUSED || result.exitCode === INTEGRATION_EXIT_CLEANUP_FAILED) {
    return result.exitCode;
  }
  if (result.exitCode === INTEGRATION_EXIT_JOURNEY_FAILED) return result.exitCode;
  return result.exitCode;
}
