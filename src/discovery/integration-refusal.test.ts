// CLI-level tests for `tools/e2e-discover.mjs --mode=integration` refusal
// behaviour (task 5.2, spec DX-17): without explicit safe configuration the
// integration run must refuse cleanly with exit code 2 before touching any
// network target, print only env NAMES/reasons, and write a safe report.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCRIPT = path.join(ROOT, "tools", "e2e-discover.mjs");

function cleanEnv(extra: Record<string, string> = {}): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!key.startsWith("DISCOVER_E2E_")) env[key] = value;
  }
  return { ...env, ...extra };
}

function runIntegration(extraEnv: Record<string, string> = {}): {
  status: number | null;
  stderr: string;
  stdout: string;
  reportDir: string;
  report: Record<string, unknown> | null;
} {
  const reportDir = fs.mkdtempSync(path.join(os.tmpdir(), "discover-int-refusal-"));
  const res = spawnSync(
    process.execPath,
    [SCRIPT, "--mode=integration", `--report-dir=${reportDir}`],
    { cwd: ROOT, env: cleanEnv(extraEnv), encoding: "utf8", timeout: 30000 },
  );
  const reportPath = path.join(reportDir, "integration-e2e-report.json");
  let report: Record<string, unknown> | null = null;
  if (fs.existsSync(reportPath)) {
    report = JSON.parse(fs.readFileSync(reportPath, "utf8")) as Record<string, unknown>;
  }
  return { status: res.status, stderr: res.stderr ?? "", stdout: res.stdout ?? "", reportDir, report };
}

describe("--mode=integration refusal (task 5.2)", () => {
  it("refuses with exit 2 when no DISCOVER_E2E_* configuration is present", () => {
    const run = runIntegration();
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("Integration mode refused (exit 2)");
    expect(run.stderr).toContain("before any write");
    for (const name of [
      "DISCOVER_E2E_PLATFORM_URL",
      "DISCOVER_E2E_STUDIO_URL",
      "DISCOVER_E2E_DATABASE_URL",
      "DISCOVER_E2E_BRANCH",
      "DISCOVER_E2E_ALLOW_DEV",
    ]) {
      expect(run.stderr).toContain(name);
    }
    expect(run.report?.status).toBe("refused");
    expect(run.report?.exitCode).toBe(2);
    expect(run.report?.reason).toBe("guardrails-refused-before-write");
    fs.rmSync(run.reportDir, { recursive: true, force: true });
  });

  it("refuses production targets before any network request and never writes secrets to report/stderr", () => {
    const secretDb =
      "postgres://neondb_owner:very-secret-pw@ep-cool-dev-1.us-east-2.aws.neon.tech/neondb?sslmode=require";
    const secretToken = "studio-token-must-not-appear";
    const run = runIntegration({
      DISCOVER_E2E_PLATFORM_URL: "https://essexfr.org",
      DISCOVER_E2E_STUDIO_URL: "https://essexfr-studio-preview.acct.workers.dev",
      DISCOVER_E2E_DATABASE_URL: secretDb,
      DISCOVER_E2E_BRANCH: "main",
      DISCOVER_E2E_ALLOW_DEV: "1",
      DISCOVER_E2E_STUDIO_API_TOKEN: secretToken,
    });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("PRODUCTION_TARGET");
    expect(run.stderr).toContain("PRODUCTION_BRANCH");
    expect(run.stderr).not.toContain("very-secret-pw");
    expect(run.stderr).not.toContain(secretToken);
    const reportText = JSON.stringify(run.report);
    expect(reportText).not.toContain("very-secret-pw");
    expect(reportText).not.toContain(secretToken);
    expect(run.report?.status).toBe("refused");
    fs.rmSync(run.reportDir, { recursive: true, force: true });
  });

  it("refuses without explicit DISCOVER_E2E_ALLOW_DEV=1 opt-in", () => {
    const run = runIntegration({
      DISCOVER_E2E_PLATFORM_URL: "https://essexfr-platform-preview.acct.workers.dev",
      DISCOVER_E2E_STUDIO_URL: "https://essexfr-studio-preview.acct.workers.dev",
      DISCOVER_E2E_DATABASE_URL:
        "postgres://neondb_owner:pw@ep-cool-dev-1.us-east-2.aws.neon.tech/neondb?sslmode=require",
      DISCOVER_E2E_BRANCH: "feat/discover-dev",
      DISCOVER_E2E_ALLOW_DEV: "0",
    });
    expect(run.status).toBe(2);
    expect(run.stderr).toContain("NOT_OPTED_IN");
    expect(run.stderr).toContain("DISCOVER_E2E_ALLOW_DEV");
    fs.rmSync(run.reportDir, { recursive: true, force: true });
  });
});
