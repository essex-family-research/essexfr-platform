// Render, copy, CSP and CSS-hygiene tests for the v50 auth pages
// (OpenSpec add-auth-pages AUTH-R1…R7, signup-three-steps AUTHFIT-R1/FORGOT-R1
// and add-email-verification-signup EMAILVER-R7/R7b/R8). Legacy (V50_SHELL=off)
// rendering lives in wall.test.ts golden fixtures.

import { describe, expect, it } from "vitest";
import {
  AUTH_CSS,
  AUTH_MEDIA,
  AUTH_PUBLIC_MEDIA_ORIGIN,
  AUTH_TOWER_IMAGE,
  EMAIL_INVALID_ERROR,
  FORGOT_FAILED_ERROR,
  FORGOT_RATE_LIMIT_ERROR,
  FORGOT_SENT_NOTICE,
  FORGOT_UNAVAILABLE_MESSAGE,
  renderForgotPasswordPage,
  renderSignInPage,
  renderSignUpPage,
  renderVerifyEmailPage,
  SIGNIN_FIELDS_ERROR,
  SIGNIN_GENERIC_ERROR,
  SIGNIN_RATE_LIMIT_ERROR,
  SIGNUP_ADDRESS_ERROR,
  SIGNUP_CLIENT_MESSAGES,
  SIGNUP_CODE_ERROR,
  SIGNUP_CODE_HINT,
  SIGNUP_CODE_REJECTED_ERROR,
  SIGNUP_CREATED_NOTICE,
  SIGNUP_EMAIL_FAILED_ERROR,
  SIGNUP_EMAIL_UNAVAILABLE_ERROR,
  SIGNUP_EMAIL_UNAVAILABLE_NOTICE,
  SIGNUP_FIELDS_ERROR,
  SIGNUP_NAME_ERROR,
  SIGNUP_NOSCRIPT_CSS,
  SIGNUP_PASSWORD_ERROR,
  SIGNUP_PASSWORD_MATCH_ERROR,
  SIGNUP_PHONE_ADDRESS_HINT,
  SIGNUP_PHONE_ERROR,
  SIGNUP_RATE_LIMIT_ERROR,
  SIGNUP_RESEND_COOLDOWN_SECONDS,
  SIGNUP_RESEND_LABEL,
  SIGNUP_RESEND_NOTICE,
  SIGNUP_TERMS_ERROR,
  SIGNUP_TERMS_FALLBACK_NAME,
  SIGNUP_TERMS_PREFIX,
  SIGNUP_TERMS_SUFFIX,
  SIGNUP_UNAVAILABLE_ERROR,
  SIGNUP_USERNAME_ERROR,
  SIGNUP_USERNAME_UNAVAILABLE_ERROR,
  SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR,
  SIGNUP_VERIFY_FIELDS_ERROR,
  SIGNUP_VERIFY_NOTICE,
  VERIFY_CLIENT_MESSAGES,
} from "./auth-pages";
import {
  EYE_SCRIPT,
  SIGNUP_SCRIPT,
  SIGNUP_SCRIPT_HASH,
  VERIFY_SCRIPT,
  VERIFY_SCRIPT_HASH,
} from "./signup-script";

function mainOf(html: string): string {
  return html.match(/<main id="main">([\s\S]*)<\/main>/)?.[1] ?? "";
}

function scriptCount(html: string): number {
  return (html.match(/<script\b/g) ?? []).length;
}

function normalise(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function stepOf(main: string, n: number): string {
  const start = main.indexOf(`data-step="${n}"`);
  expect(start, `step ${n} exists`).toBeGreaterThanOrEqual(0);
  const sectionStart = main.lastIndexOf("<section", start);
  const next = n < 3 ? main.indexOf(`data-step="${n + 1}"`, start) : -1;
  const end = next === -1 ? main.indexOf("</form>", start) : main.lastIndexOf("<section", next);
  return main.slice(sectionStart, end);
}

describe("shared reference-design rules across the three auth pages", () => {
  // Menubar v11: every shell page ships SHELL_SCRIPT + MENUBAR_SCRIPT, plus
  // the page's own script (EYE on sign-in, SIGNUP on /wall/signup; forgot has
  // none) — so 3 / 3 / 2 inline scripts.
  const pages: Array<[string, string, number]> = [
    ["sign-in", renderSignInPage(), 3],
    ["sign-up", renderSignUpPage(), 3],
    ["forgot", renderForgotPasswordPage({ emailAvailable: false }), 2],
  ];

  it("composes the ONE shared v50 shell (public context: menubar, burger, footer, no sidebar) and auth-shell body class", () => {
    for (const [name, html] of pages) {
      // Canonical shared Menubar: the generated site-header replaces the old pill header.
      expect(html, name).toContain('<header id="top" class="site-header"');
      expect(html, name).toContain('<nav aria-label="Main">');
      expect(html, name).toContain('data-menu="mobile"');
      expect(html, name).toContain('aria-controls="mega-mobile"');
      expect(html, name).toContain('id="mega-mobile"');
      // guest account actions: Sign in + the Create account CTA
      expect(html, name).toContain('class="signin" href="/wall/login"');
      expect(html, name).toContain('class="cta" href="/wall/signup"');
      expect(html, name).toContain('<footer class="efr-footer">');
      expect(html, name).not.toContain("<aside");
      // The old pill header chrome never renders as MARKUP. (SHELL_SCRIPT's
      // body still carries inert legacy selector strings — those are script
      // text, not elements, so strip <script> bodies before asserting.)
      const markup = html.replace(/<script>[\s\S]*?<\/script>/g, "");
      expect(markup, name).not.toContain('<header class="bar">');
      expect(markup, name).not.toContain("pill-nav");
      expect(markup, name).not.toContain("data-menu-button");
      expect(markup, name).not.toContain('id="mobile-menu"');
      expect(html, name).toContain('<meta name="robots" content="noindex, nofollow">');
      expect(html, name).toContain('<body class="site site--public auth-shell">');
      expect(html, name).not.toMatch(/\son(?:click|input|submit|change|load)=/i);
      expect(html, name).not.toContain("javascript:");
    }
  });

  it("emits only the allowed inline scripts (shell + EYE script on login; signup script on /wall/signup; shell only on forgot)", () => {
    for (const [name, html, expected] of pages) {
      expect(scriptCount(html), name).toBe(expected);
    }
    const signup = renderSignUpPage();
    expect(signup).toContain(`<script>${SIGNUP_SCRIPT}</script>`);
    expect(signup.indexOf("<script>")).toBeLessThan(signup.lastIndexOf("<script>"));
    const signin = renderSignInPage();
    expect(signin).toContain(`<script>${EYE_SCRIPT}</script>`);
    expect(signin).not.toContain(SIGNUP_SCRIPT);
    expect(signup).not.toContain(EYE_SCRIPT);
    expect(renderForgotPasswordPage({ emailAvailable: false })).not.toContain(SIGNUP_SCRIPT);
    expect(renderForgotPasswordPage({ emailAvailable: false })).not.toContain(EYE_SCRIPT);
  });

  it("uses the approved v50 menubar, never the reference's old one", () => {
    const html = renderSignInPage();
    const start = html.indexOf('<nav aria-label="Main">');
    expect(start, "canonical menubar nav exists").toBeGreaterThanOrEqual(0);
    const nav = html.slice(start, html.indexOf("</nav>", start));
    for (const label of ["Home", "Collections", "Learning", "Mysteries", "Community"]) {
      expect(nav, label).toContain(`>${label}`);
    }
    expect(nav).not.toContain("Wills");
    expect(nav).not.toContain("Maps");
    // the reference's old header/nav never renders as MARKUP (script bodies
    // may still name the inert legacy selectors — strip them first)
    const markup = html.replace(/<script>[\s\S]*?<\/script>/g, "");
    expect(markup).not.toContain('<header class="bar">');
    expect(markup).not.toContain("pill-nav");
    expect(markup).not.toContain("data-mega-button");
    expect(markup).not.toContain('id="mega-panel"');
  });

  it("hides Google, Passkey, Apple and the 'or' divider entirely (no dead buttons)", () => {
    for (const [name, html] of pages) {
      const main = mainOf(html);
      expect(main, name).not.toMatch(/Google|Passkey|Apple|Sign in with|Continue with/i);
      expect(main, name).not.toContain("auth-or");
      expect(main, name).not.toContain("auth-divider");
      expect(main, name).not.toContain("<hr");
    }
  });

  it("renders one rounded card with a left photographic panel and a right form panel", () => {
    for (const [name, html] of pages) {
      const main = mainOf(html);
      expect(main, name).toContain('<div class="auth-card">');
      expect(main, name).toContain('<div class="auth-media">');
      expect(main, name).toContain('<div class="auth-panel">');
      expect(main.indexOf("auth-media")).toBeLessThan(main.indexOf("auth-panel"));
      expect(main, name).toContain('<div class="auth-backdrop" aria-hidden="true">');
      expect(main, name).toContain(
        '<img class="auth-media-img" src="https://public-media.essexfr.org/media/astro-public/community/strauss-western-signin-unsplash.webp" alt="" decoding="async">',
      );
      expect(main, name).toContain(
        '<img class="auth-backdrop-img" src="https://public-media.essexfr.org/media/astro-public/community/strauss-western-signin-unsplash.webp" alt="">',
      );
    }
  });

  it("uses the mockup's ESSEX FAMILY RESEARCH pill (never red) on both sign-in and sign-up", () => {
    for (const html of [renderSignInPage(), renderSignUpPage()]) {
      const main = mainOf(html);
      expect(main).toContain('<div class="auth-media-top"><p class="auth-eyebrow">Essex Family Research</p></div>');
      expect(main).not.toContain(">Community</p>");
      expect(main).not.toContain('<label for=');
    }
    const css = AUTH_CSS.match(/\.auth-eyebrow \{[^}]*\}/)?.[0] ?? "";
    expect(css).toContain("color: var(--colors-on-accent)");
    expect(css).toContain("text-transform: uppercase");
    expect(css).toContain("border-radius: var(--radius-pill)");
    expect(css).toContain("background: color-mix(in srgb, var(--colors-title) 36%, transparent)");
    expect(AUTH_CSS).not.toContain("--colors-cream");
  });

  it("has exactly one h1 per page (the form title)", () => {
    for (const [name, html] of pages) {
      expect((html.match(/<h1\b/g) ?? []).length, name).toBe(1);
    }
  });
});

describe("renderSignInPage — Welcome back (AUTH-R1, AUTH-R2 copy)", () => {
  const html = renderSignInPage();
  const main = mainOf(html);

  it("renders the approved title, subtitle and left panel copy", () => {
    expect(html).toContain("<title>Welcome back — Essex Family Research</title>");
    expect(html).toContain("<title>Welcome back — Essex Family Research</title>");
    expect(main).toContain('<h1 class="auth-title">Welcome back</h1>');
    expect(main).toContain('<p class="auth-subtitle">Sign in to your private research home.</p>');
    expect(main).toContain('<p class="auth-headline">Your research, together.</p>');
    expect(main).toContain(
      '<p class="auth-lead">Return to your documents, research partners and private rooms — exactly where you left them.</p>',
    );
    expect(main).toContain(AUTH_MEDIA.signIn);
  });

  it("renders placeholder-only fields (aria-label, no visible label) and the eye toggle", () => {
    expect(main).not.toContain('<label for="login-email">');
    expect(main).not.toContain('<label for="login-password">');
    expect(main).not.toContain('<span class="auth-icon"');
    expect(main).toContain('id="login-email" name="email" type="email" autocomplete="email" aria-label="Email" placeholder="Email" required maxlength="254" spellcheck="false" inputmode="email"');
    expect(main).toContain('id="login-password" name="password" type="password" autocomplete="current-password" aria-label="Password" placeholder="Password" required maxlength="128"');
    // Lucide eye + eye-off both render server-side, hidden until the hashed
    // EYE_SCRIPT wires the button (no dead button without JavaScript).
    expect(main).toContain('<div class="auth-control auth-pw">');
    expect(main).toContain('<button type="button" class="auth-pw-toggle" data-pw-toggle="login-password" aria-label="Show password" hidden>');
    expect(main).toContain('<svg class="auth-eye"');
    expect(main).toContain('<svg class="auth-eye-off"');
  });

  it("renders the Remember me checkbox (checked, real field) and Forgot password link", () => {
    expect(main).toContain('<label class="auth-check" for="login-remember"><input id="login-remember" type="checkbox" name="rememberMe" value="on" checked aria-describedby="login-remember-hint"><span>Remember me</span></label>');
    expect(main).toContain('<a class="auth-link" href="/wall/forgot">Forgot password</a>');
    expect(main).toContain("Stay signed in on this device for up to 12 hours.");
  });

  it("renders the solid pill Sign in button (no arrow cells) and the mockup footer switch", () => {
    expect(main).toContain('<button class="auth-submit" type="submit">Sign in</button>');
    expect(main).not.toContain("auth-submit-arrow");
    expect(main).toContain('<p class="auth-footer">New here? <a class="auth-link" href="/wall/signup">Create account</a></p>');
    expect(main).toContain('method="post" action="/wall/login"');
  });

  it("renders the setup notice as a status and errors as an alert, escaped", () => {
    const notice = renderSignInPage({ notice: "Password saved. Sign in with your email and password." });
    expect(notice).toContain('role="status"');
    expect(notice).toContain("Password saved. Sign in with your email and password.");
    const err = renderSignInPage({ error: SIGNIN_GENERIC_ERROR });
    expect(err).toContain('class="auth-alert" role="alert"');
    expect(err).toContain(SIGNIN_GENERIC_ERROR);
    const xss = renderSignInPage({ error: '<img src=x onerror=alert(1)>', notice: "<script>x</script>" });
    expect(xss).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(xss).not.toContain("<img src=x onerror");
    expect(xss).not.toContain("<script>x</script>");
  });

  it("has no alert or status box by default", () => {
    expect(main).not.toContain('role="alert"');
    expect(main).not.toContain('role="status"');
  });
});

describe("renderSignUpPage — Create account, Step 1 of email-verified sign-up (EMAILVER-R7)", () => {
  const html = renderSignUpPage();
  const main = mainOf(html);
  const step1 = stepOf(main, 1);

  it("renders the approved title, subtitle, progress bar (Step 1 of 3) and left panel copy", () => {
    expect(html).toContain("<title>Create new account — Essex Family Research</title>");
    expect(main).toContain('<h1 class="auth-title">Create new account</h1>');
    expect(main).toContain('<p class="auth-subtitle">Three short steps. Private by default.</p>');
    expect(main).toContain('<div class="auth-progress" role="progressbar" aria-label="Step 1 of 3" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span><span class="auth-progress-seg"></span></div>');
    expect(main).toContain('<p class="auth-headline">Create new account</p>');
    expect(main).toContain(
      '<p class="auth-lead">Create a private research home, find people researching near your families, and preserve the evidence that matters.</p>',
    );
    expect(main).toContain(AUTH_MEDIA.signUp);
  });

  it("has ONE form posting natively to /wall/signup with the Step-1 section only", () => {
    expect((main.match(/<form\b/g) ?? []).length).toBe(1);
    expect(main).toContain('<form class="auth-form auth-signup" method="post" action="/wall/signup" autocomplete="on" data-signup-form>');
    expect((main.match(/<section class="auth-step/g) ?? []).length).toBe(1);
    expect(main).toContain('<section class="auth-step is-active" data-step="1">');
    expect(main).not.toContain('data-step="2"');
    expect(main).not.toContain('data-step="3"');
    expect(step1.slice(0, step1.indexOf(">"))).not.toContain("hidden");
  });

  it("Step 1 fields in the approved order: Full Name, Username, Email, Password, Re-enter Password, Continue (placeholder-only)", () => {
    const order = [
      'aria-label="Full Name"',
      'aria-label="Username"',
      'aria-label="Email"',
      'aria-label="Password, at least 12 characters"',
      'aria-label="Re-enter password"',
    ];
    let previous = -1;
    for (const marker of order) {
      const at = step1.indexOf(marker);
      expect(at, marker).toBeGreaterThan(previous);
      previous = at;
    }
    expect(step1).not.toContain("<label for=");
    expect(step1).not.toContain('<span class="auth-icon"');
    expect(step1).toContain('id="signup-name" name="name" type="text" autocomplete="name" aria-label="Full Name" placeholder="Full name" required maxlength="100" aria-describedby="signup-name-error"');
    expect(step1).toContain('id="signup-username" name="username" type="text" autocomplete="username" aria-label="Username" placeholder="Username" required minlength="3" maxlength="30" pattern="[A-Za-z0-9_]{3,30}" autocapitalize="none" spellcheck="false" aria-describedby="signup-username-error" inputmode="text"');
    // Minimal text (mockup): no username/password hint lines at all.
    expect(step1).not.toContain("signup-username-hint");
    expect(step1).not.toContain("signup-password-hint");
    expect(step1).toContain('id="signup-email" name="email" type="email" autocomplete="email" aria-label="Email" placeholder="Email" required maxlength="254" spellcheck="false" aria-describedby="signup-email-error" inputmode="email"');
    expect(step1).toContain('id="signup-password" name="password" type="password" autocomplete="new-password" aria-label="Password, at least 12 characters" placeholder="Password (at least 12 characters)" required minlength="12" maxlength="128" aria-describedby="signup-password-error"');
    expect(step1).toContain('id="signup-password-confirm" name="passwordConfirm" type="password" autocomplete="new-password" aria-label="Re-enter password" placeholder="Re-enter password" required maxlength="128" aria-describedby="signup-password-confirm-error"');
    // Eye toggle on the password field only (as in the mockup); the Re-enter
    // field and the whole button row stay toggle-free.
    expect(step1).toContain('<button type="button" class="auth-pw-toggle" data-pw-toggle="signup-password" aria-label="Show password" hidden>');
    expect((step1.match(/data-pw-toggle=/g) ?? []).length).toBe(1);
    // Native submit (no JS-only step button): works with and without JavaScript.
    expect(step1).toContain('<button class="auth-submit" type="submit">Continue</button>');
    expect(step1).not.toContain("data-step-next");
  });

  it("has no Invite code field and no invitation wording anywhere on the page", () => {
    expect(html).not.toMatch(/invit/i);
    expect(html).not.toContain('name="inviteCode"');
    expect(html).not.toContain("signup-invite");
    expect(html).not.toContain("Terms of Service</a>");
  });

  it("every Step-1 input has an inline role=alert error slot referenced by aria-describedby", () => {
    for (const id of [
      "signup-name",
      "signup-username",
      "signup-email",
      "signup-password",
      "signup-password-confirm",
    ]) {
      expect(main, id).toContain(`aria-describedby="${id}-error"`);
      expect(main, id).toContain(`<p class="auth-error" id="${id}-error" role="alert" hidden></p>`);
    }
  });

  it("renders the Sign in footer link and the Step-1 signup script (no dialog or timers on this page)", () => {
    expect(main).toContain('<p class="auth-footer">Already have an account? <a class="auth-link" href="/wall/login">Sign in</a></p>');
    expect(html).toContain('<script>' + SIGNUP_SCRIPT + '</script>');
    expect(html).not.toContain(VERIFY_SCRIPT);
    expect(SIGNUP_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    // No Community Rules dialog on the Step-1 page (the noscript in-flow CSS is
    // only attached to the verification screen, which hosts the dialog).
    expect(main).not.toContain("rules-dialog");
    expect(main).not.toContain("<dialog");
    expect(html).not.toContain(SIGNUP_NOSCRIPT_CSS);
  });

  it("shows the honest unavailable notice on GET when email verification is not configured (EMAILVER-R8)", () => {
    const off = renderSignUpPage({ emailUnavailable: true });
    const offMain = mainOf(off);
    expect(offMain).toContain(SIGNUP_EMAIL_UNAVAILABLE_NOTICE);
    expect(offMain).toContain('<p class="auth-notice" role="status">');
    expect(offMain.indexOf(SIGNUP_EMAIL_UNAVAILABLE_NOTICE)).toBeLessThan(offMain.indexOf('data-step="1"'));
    // Still renders Step 1 so the user sees the same page (nothing is claimed sent).
    expect(offMain).toContain('aria-label="Full Name"');
    expect(offMain).not.toMatch(/code has been sent|email sent/i);
    expect(SIGNUP_EMAIL_UNAVAILABLE_NOTICE).toBe(
      "Email verification is not available yet. New accounts cannot be created right now, and nothing you enter will be saved.",
    );
    expect(html).not.toContain(SIGNUP_EMAIL_UNAVAILABLE_NOTICE);
  });

  it("renders truthful errors as an alert outside the form and pins the canonical messages", () => {
    const failed = renderSignUpPage({ error: SIGNUP_USERNAME_UNAVAILABLE_ERROR });
    const failedMain = mainOf(failed);
    const alertAt = failedMain.indexOf('<div class="auth-alert" role="alert">');
    expect(alertAt).toBeGreaterThanOrEqual(0);
    expect(alertAt).toBeLessThan(failedMain.indexOf("data-signup-form"));
    expect(failedMain).toContain(SIGNUP_USERNAME_UNAVAILABLE_ERROR);
    expect(SIGNUP_USERNAME_UNAVAILABLE_ERROR).toBe("That username is not available. Try a different one.");
    expect(SIGNUP_EMAIL_UNAVAILABLE_ERROR).toBe(
      "Email verification is not available yet. No account was created and nothing you entered was saved. Please try again later.",
    );
    expect(SIGNUP_EMAIL_FAILED_ERROR).toContain("No account was created and nothing you entered was saved.");
    expect(SIGNUP_UNAVAILABLE_ERROR).toContain("No account was created and nothing you entered was saved.");
    expect(SIGNUP_RATE_LIMIT_ERROR).toContain("Wait a minute");
    expect(SIGNUP_CREATED_NOTICE).toBe("Account created. Sign in with your email and password.");
    expect(SIGNUP_NAME_ERROR).toBe("Enter your full name.");
    expect(SIGNUP_USERNAME_ERROR).toBe("Enter a username of 3 to 30 letters, numbers or underscores.");
    expect(SIGNUP_PASSWORD_ERROR).toBe("Use a password of at least 12 characters.");
    expect(SIGNUP_PASSWORD_MATCH_ERROR).toBe("The two passwords do not match.");
    expect(EMAIL_INVALID_ERROR).toBe("Enter a valid email address.");
    expect(SIGNUP_FIELDS_ERROR).toBe("Enter your full name, username, email and password, then try again.");
  });

  it("pins Step-1 client/server message parity", () => {
    expect(SIGNUP_CLIENT_MESSAGES).toEqual({
      name: SIGNUP_NAME_ERROR,
      username: SIGNUP_USERNAME_ERROR,
      email: EMAIL_INVALID_ERROR,
      password: SIGNUP_PASSWORD_ERROR,
      confirm: SIGNUP_PASSWORD_MATCH_ERROR,
    });
    for (const message of Object.values(SIGNUP_CLIENT_MESSAGES)) {
      expect(SIGNUP_SCRIPT).toContain(JSON.stringify(message).slice(1, -1));
    }
  });
});

describe("renderVerifyEmailPage — Step 2 + Step 3 verification screen (EMAILVER-R7/R7b/R8)", () => {
  const email = "alice@example.org";
  const name = "Alice Example";
  const token = "ab".repeat(32);
  const html = renderVerifyEmailPage({ email, name, pendingToken: token });
  const main = mainOf(html);
  const step2 = stepOf(main, 2);
  const step3 = stepOf(main, 3);

  it("renders the title, subtitle, progress (Step 2 of 3) and the same auth card media", () => {
    expect(html).toContain("<title>Verify your email — Essex Family Research</title>");
    expect(main).toContain('<h1 class="auth-title">Verify your email</h1>');
    expect(main).toContain('<p class="auth-subtitle">Enter the 6-digit code sent to alice@example.org.</p>');
    expect(main).toContain('<div class="auth-progress" role="progressbar" aria-label="Step 2 of 3" aria-valuemin="1" aria-valuemax="3" aria-valuenow="2"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span></div>');
    expect(main).toContain('<p class="auth-headline">Create new account</p>');
    expect(main).toContain(AUTH_MEDIA.signUp);
    expect(html).toContain("<script>" + VERIFY_SCRIPT + "</script>");
    expect(html).not.toContain(SIGNUP_SCRIPT);
  });

  it("has ONE form posting to /wall/signup/verify with two ordered step sections visible without JS", () => {
    expect((main.match(/<form\b/g) ?? []).length).toBe(1);
    expect(main).toContain('<form class="auth-form auth-signup auth-verify" method="post" action="/wall/signup/verify" autocomplete="on" data-verify-form data-resend-cooldown="60">');
    expect((main.match(/<section class="auth-step/g) ?? []).length).toBe(2);
    expect(main.indexOf('data-step="2"')).toBeLessThan(main.indexOf('data-step="3"'));
    expect(main).toContain('<section class="auth-step is-active" data-step="2">');
    expect(main).toContain('<section class="auth-step" data-step="3">');
    for (const step of [step2, step3]) {
      expect(step.slice(0, step.indexOf(">"))).not.toContain("hidden");
    }
    expect(main).toContain('<p class="auth-sr-only" aria-live="polite" data-step-status></p>');
    expect(main).toContain('<p class="auth-link-row"><a class="auth-link" href="/wall/signup">Use a different email</a></p>');
  });

  it("carries email, display name and pending token only as escaped hidden inputs", () => {
    expect(main).toContain(`<input type="hidden" name="email" value="${email}">`);
    expect(main).toContain(`<input type="hidden" name="name" value="${name}">`);
    expect(main).toContain(`<input type="hidden" name="pending" value="${token}">`);
    expect((main.match(/type="hidden"/g) ?? []).length).toBe(3);
  });

  it("Step 2: notice, 6-digit code field, Phone number, Address + truthful not-stored hint, Resend code + Continue", () => {
    expect(step2).toContain(SIGNUP_VERIFY_NOTICE);
    expect(SIGNUP_VERIFY_NOTICE).toBe(
      "If that email address can be registered, a 6-digit code has been sent to it. The code expires 10 minutes after it is sent.",
    );
    expect(step2).not.toContain("<label for=");
    expect(step2).not.toContain('<span class="auth-icon"');
    expect(step2).toContain('id="signup-code" name="code" type="text" autocomplete="one-time-code" aria-label="Verification code" placeholder="Enter the 6-digit code" required minlength="6" maxlength="6" pattern="[0-9]{6}" autocapitalize="none" spellcheck="false" aria-describedby="signup-code-hint signup-code-error" inputmode="numeric"');
    expect(step2).toContain('<p class="auth-hint" id="signup-code-hint">Enter the 6 digits from the email. The code expires 10 minutes after it is sent.</p>');
    expect(step2).toContain('id="signup-phone" name="phone" type="tel" autocomplete="tel" aria-label="Phone number" placeholder="Phone number" required maxlength="40" aria-describedby="signup-phone-error" inputmode="tel"');
    expect(step2).toContain('id="signup-address" name="address" type="text" autocomplete="street-address" aria-label="Address" placeholder="Address" required maxlength="200" aria-describedby="signup-phone-address-hint signup-address-error"');
    expect(step2).toContain('<p class="auth-hint" id="signup-phone-address-hint">Your phone and address are saved privately with your account — never shown publicly.</p>');
    expect(SIGNUP_PHONE_ADDRESS_HINT).toContain("saved privately");
    // Resend posts natively to /wall/signup/resend without validating the form; Continue is JS-only.
    expect(step2).toContain('<button class="auth-back auth-resend" type="submit" formaction="/wall/signup/resend" formnovalidate data-resend-button><span data-resend-label>Resend code</span></button>');
    expect(step2).toContain('data-step-next data-next-step="2"');
    expect(step2).toContain('data-step-next data-next-step="2"');
    expect(step2).not.toContain('<span class="auth-submit-label">');
    expect(step2).toContain('<p class="auth-error" id="signup-code-error" role="alert" hidden></p>');
    expect(step2).toContain('<p class="auth-error" id="signup-phone-error" role="alert" hidden></p>');
    expect(step2).toContain('<p class="auth-error" id="signup-address-error" role="alert" hidden></p>');
    expect(SIGNUP_RESEND_LABEL).toBe("Resend code");
    expect(SIGNUP_RESEND_COOLDOWN_SECONDS).toBe(60);
  });

  it("Step 3: ONE required Terms checkbox with the EXACT sentence and the dynamic full name, Community Rules modal, Create account", () => {
    expect((step3.match(/type="checkbox"/g) ?? []).length).toBe(1);
    expect(step3).toContain('<div class="auth-terms">');
    expect(step3).toContain('<input id="signup-terms" type="checkbox" name="termsAccepted" value="on" required aria-describedby="signup-terms-error">');
    expect(step3).toContain(`<span class="auth-terms-text">By checking this box, I, <span data-terms-name>Alice Example</span>, agree to the Terms of Service and Community Rules. I understand that Archive Materials are for my personal research only, and that I must not post pornographic material, advertising, or material copied from subscription services, books or archives. Content that breaches the Terms may be removed without prior notice.</span>`);
    const sentence = normalise(`${SIGNUP_TERMS_PREFIX}Alice Example${SIGNUP_TERMS_SUFFIX}`);
    expect(sentence).toBe(
      "By checking this box, I, Alice Example, agree to the Terms of Service and Community Rules. I understand that Archive Materials are for my personal research only, and that I must not post pornographic material, advertising, or material copied from subscription services, books or archives. Content that breaches the Terms may be removed without prior notice.",
    );
    expect(step3).toContain('<a class="auth-link auth-rules-trigger" href="#community-rules" data-rules-open aria-haspopup="dialog" aria-controls="community-rules">Community Rules</a>');
    expect(step3).not.toMatch(/href="[^"]*"[^>]*>Terms of Service/);
    expect(step3).toContain('<p class="auth-error" id="signup-terms-error" role="alert" hidden></p>');
    expect(step3).toContain('<button class="auth-back" type="button" data-step-prev>Back</button>');
    expect(step3).toContain('<button class="auth-submit" type="submit" data-verify-submit>Create account</button>');
    expect(step3).toContain("data-verify-submit");
    expect(step3).toContain('<dialog class="rules-dialog" id="community-rules" aria-labelledby="community-rules-title" data-rules-dialog>');
    expect(step3).toContain('type="button" data-rules-close');
    for (let n = 1; n <= 11; n += 1) {
      expect(step3, `section ${n}`).toContain(`${n}. `);
    }
    expect(step3).toContain("Last updated: Dec 26, 2026");
  });

  it("falls back to the placeholder name when no display name is given", () => {
    const blank = renderVerifyEmailPage({ email, name: "  ", pendingToken: token });
    expect(mainOf(blank)).toContain('<span data-terms-name>your full name</span>');
  });

  it("escapes the email, display name and pending token everywhere (no HTML injection)", () => {
    const evil = renderVerifyEmailPage({
      email: 'bad"><img src=x onerror=alert(1)>@x.test',
      name: '<script>alert("x")</script>',
      pendingToken: '"><svg onload=alert(1)>',
    });
    const evilMain = mainOf(evil);
    expect(evilMain).not.toContain("<img src=x");
    expect(evilMain).not.toContain("<script>alert");
    expect(evilMain).not.toContain("<svg onload");
    expect(evilMain).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
    expect(evilMain).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(evilMain.match(/<img /g) ?? []).toHaveLength(2); // only the two auth photos
  });

  it("renders the generic resend notice and generic rejection as status/alert boxes", () => {
    const resent = renderVerifyEmailPage({ email, name, pendingToken: token, resendNotice: SIGNUP_RESEND_NOTICE });
    expect(resent).toContain(SIGNUP_RESEND_NOTICE);
    expect(SIGNUP_RESEND_NOTICE).toBe(
      "If a verification code is pending for that email, a new code has been sent. Codes can be sent at most once every 60 seconds, up to 3 times.",
    );
    const rejected = renderVerifyEmailPage({ email, name, pendingToken: token, error: SIGNUP_CODE_REJECTED_ERROR });
    const rejectedMain = mainOf(rejected);
    expect(rejectedMain).toContain('<div class="auth-alert" role="alert">');
    expect(rejectedMain).toContain(SIGNUP_CODE_REJECTED_ERROR);
    expect(SIGNUP_CODE_REJECTED_ERROR).toBe(
      "That code was not accepted. Check the 6 digits or request a new code. Codes expire 10 minutes after they are sent.",
    );
    expect(SIGNUP_CODE_ERROR).toBe("Enter the 6 digits from the email.");
    expect(SIGNUP_PHONE_ERROR).toBe("Enter a valid phone number.");
    expect(SIGNUP_ADDRESS_ERROR).toBe("Enter your address.");
    expect(SIGNUP_VERIFY_FIELDS_ERROR).toContain("Enter the 6-digit code");
    expect(SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR).toContain("Start again");
    expect(rejectedMain).not.toMatch(/expired code|wrong code|no such email|already registered/i);
  });

  it("ships the no-JS fallback styles in <head> (in-flow rules dialog, both steps visible) and pins VERIFY message parity", () => {
    expect(html).toContain(SIGNUP_NOSCRIPT_CSS);
    expect(html.indexOf(SIGNUP_NOSCRIPT_CSS)).toBeLessThan(html.indexOf("</head>"));
    expect(SIGNUP_NOSCRIPT_CSS).toContain(".auth-signup .auth-step { display: grid; }");
    expect(SIGNUP_NOSCRIPT_CSS).toContain(".auth-signup .rules-dialog {");
    expect(VERIFY_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
    expect(VERIFY_CLIENT_MESSAGES).toEqual({
      code: SIGNUP_CODE_ERROR,
      phone: SIGNUP_PHONE_ERROR,
      address: SIGNUP_ADDRESS_ERROR,
      terms: SIGNUP_TERMS_ERROR,
    });
    for (const message of Object.values(VERIFY_CLIENT_MESSAGES)) {
      expect(VERIFY_SCRIPT).toContain(JSON.stringify(message).slice(1, -1));
    }
    expect(SIGNUP_TERMS_ERROR).toBe("Select the box to agree to the Terms of Service and Community Rules.");
  });

  it("has no Invite code field or invitation wording outside the verbatim Community Rules", () => {
    const withoutRules = html.replace(/<dialog[\s\S]*?<\/dialog>/g, "");
    expect(withoutRules).not.toMatch(/invit/i);
    expect(withoutRules).not.toContain('name="inviteCode"');
    // The verbatim Community Rules text itself is kept word-for-word (it contains "invite the member").
    expect(html).toContain("invite the member to replace it");
  });
});

describe("renderForgotPasswordPage — honest state (AUTH-R4, FORGOT-R1)", () => {
  it("unavailable (preview today): 200 page with honest status notice, no sent claim", () => {
    const html = renderForgotPasswordPage({ emailAvailable: false });
    const main = mainOf(html);
    expect(html).toContain("<title>Forgot password — Essex Family Research</title>");
    expect(main).toContain('<h1 class="auth-title">Forgot password</h1>');
    expect(main).toContain('<p class="auth-subtitle">Enter your email to request a link to choose a new password.</p>');
    expect(main).toContain('<p class="auth-notice" role="status">');
    expect(main).toContain(FORGOT_UNAVAILABLE_MESSAGE);
    expect(FORGOT_UNAVAILABLE_MESSAGE).toBe(
      "Password reset email is not available yet. Nothing has been sent. Please contact the site owner to reset your password.",
    );
    expect(main.split(FORGOT_UNAVAILABLE_MESSAGE).length - 1).toBe(1);
    expect(main).not.toContain('role="alert"');
    // the only "sent" wording is the honest negative "Nothing has been sent."
    expect(main.replaceAll("Nothing has been sent.", "")).not.toMatch(/on its way|has been sent|email sent|check your inbox/i);
    expect(main).not.toContain('<label for="forgot-email">');
    expect(main).toContain('id="forgot-email" name="email" type="email" autocomplete="email" aria-label="Email" placeholder="Email" required maxlength="254" spellcheck="false" inputmode="email"');
    expect(main).toContain('<button class="auth-submit" type="submit">Send reset link</button>');
    expect(main).toContain('<p class="auth-footer">Remembered your password? <a class="auth-link" href="/wall/login">Sign in</a></p>');
    expect(main).toContain('method="post" action="/wall/forgot"');
    expect(main).toContain('<p class="auth-headline">Your research, together.</p>');
    expect(main).toContain(AUTH_MEDIA.signIn);
  });

  it("Q3 fix: unavailable POST re-render shows the honest message ONCE, as the alert only", () => {
    const html = renderForgotPasswordPage({ emailAvailable: false, error: FORGOT_UNAVAILABLE_MESSAGE });
    const main = mainOf(html);
    expect(main.split(FORGOT_UNAVAILABLE_MESSAGE).length - 1).toBe(1);
    expect(main).toContain('<div class="auth-alert" role="alert">');
    expect(main).toContain(FORGOT_UNAVAILABLE_MESSAGE);
    expect(main).not.toContain('role="status"');
    expect(main).not.toMatch(/on its way|email sent|check your inbox/i);
  });

  it("other unavailable errors still show the status notice plus the alert", () => {
    const html = renderForgotPasswordPage({ emailAvailable: false, error: "Enter your email address." });
    const main = mainOf(html);
    expect(main).toContain('role="status"');
    expect(main).toContain('role="alert"');
    expect(main).toContain("Enter your email address.");
  });

  it("configured: no unavailable notice; success notice is the enumeration-safe wording", () => {
    const idle = renderForgotPasswordPage({ emailAvailable: true });
    expect(mainOf(idle)).not.toContain(FORGOT_UNAVAILABLE_MESSAGE);
    expect(mainOf(idle)).not.toContain('role="status"');
    expect(mainOf(idle)).not.toContain('role="alert"');

    const sent = renderForgotPasswordPage({ emailAvailable: true, notice: FORGOT_SENT_NOTICE });
    expect(mainOf(sent)).toContain('role="status"');
    expect(FORGOT_SENT_NOTICE).toBe("If an account exists for that email, a reset link is on its way.");
    expect(mainOf(sent)).not.toContain(FORGOT_UNAVAILABLE_MESSAGE);

    const failed = renderForgotPasswordPage({ emailAvailable: true, error: FORGOT_FAILED_ERROR });
    expect(mainOf(failed)).toContain('class="auth-alert" role="alert"');
    expect(FORGOT_FAILED_ERROR).toContain("Nothing has been sent.");
    expect(FORGOT_RATE_LIMIT_ERROR).toContain("Wait a few minutes");
    expect(EMAIL_INVALID_ERROR).toBe("Enter a valid email address.");
  });

  it("every message constant is plain, single-purpose and carries no input placeholder", () => {
    for (const text of [
      SIGNIN_GENERIC_ERROR,
      SIGNIN_RATE_LIMIT_ERROR,
      SIGNIN_FIELDS_ERROR,
      SIGNUP_CREATED_NOTICE,
      SIGNUP_RATE_LIMIT_ERROR,
      SIGNUP_FIELDS_ERROR,
      SIGNUP_NAME_ERROR,
      SIGNUP_USERNAME_ERROR,
      SIGNUP_USERNAME_UNAVAILABLE_ERROR,
      SIGNUP_USERNAME_UNAVAILABLE_VERIFY_ERROR,
      SIGNUP_ADDRESS_ERROR,
      SIGNUP_PASSWORD_ERROR,
      SIGNUP_PASSWORD_MATCH_ERROR,
      SIGNUP_TERMS_ERROR,
      SIGNUP_EMAIL_UNAVAILABLE_NOTICE,
      SIGNUP_EMAIL_UNAVAILABLE_ERROR,
      SIGNUP_EMAIL_FAILED_ERROR,
      SIGNUP_UNAVAILABLE_ERROR,
      SIGNUP_VERIFY_NOTICE,
      SIGNUP_CODE_HINT,
      SIGNUP_CODE_ERROR,
      SIGNUP_CODE_REJECTED_ERROR,
      SIGNUP_VERIFY_FIELDS_ERROR,
      SIGNUP_PHONE_ADDRESS_HINT,
      SIGNUP_PHONE_ERROR,
      SIGNUP_RESEND_NOTICE,
      FORGOT_UNAVAILABLE_MESSAGE,
      FORGOT_SENT_NOTICE,
      FORGOT_RATE_LIMIT_ERROR,
      FORGOT_FAILED_ERROR,
      EMAIL_INVALID_ERROR,
    ]) {
      expect(text.length).toBeGreaterThan(10);
      expect(text).not.toMatch(/[{}<>]/);
    }
    expect(SIGNIN_GENERIC_ERROR).toBe("Sign-in failed. Email or password was not accepted.");
    expect(SIGNIN_RATE_LIMIT_ERROR).toBe("Sign-in failed. Too many sign-in attempts. Wait a minute and try again.");
  });
});

// ---------------------------------------------------------------------------
// AUTH_CSS hygiene (AUTH-R7, SIGNUP-R3, AUTHFIT-R1)
// ---------------------------------------------------------------------------

const HEX_LITERAL = /#[0-9a-fA-F]{3,8}/;
const FUNCTION_COLOUR = /\b(?:rgb|rgba|hsl|hsla)\s*\(/i;
const NAMED_COLOUR =
  /(?<![-\w])(?:white|black|red|blue|green|gray|grey|orange|purple|yellow|pink|brown|silver|maroon|navy|teal|olive|lime|aqua|fuchsia|crimson|gold|beige|ivory|salmon|tan|wheat|azure|lavender|indigo|violet|cyan|magenta|coral|khaki|bronze)(?![\w-])/i;
const BORDER_DECLARATION = /(^|[;\s{])border(?:-(?:top|right|bottom|left|width|style|color))?\s*:/;

/** First top-level AUTH_CSS block for `selector` (shared by the hygiene tests). */
function rule0(selector: string): string {
  return (
    AUTH_CSS.match(
      new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{[^}]*\\}`),
    )?.[0] ?? ""
  );
}

describe("AUTH_CSS hygiene", () => {
  it("page-shell side padding follows the 22px desktop / 16px mobile standard", () => {
    // secondary fix: .auth-page sides were 40/14 (viewport clamp) — the card
    // design (865px max-width, viewport-fit heights) is unchanged.
    expect(rule0(".auth-page")).toContain("padding: 14px 16px 22px");
    expect(AUTH_CSS).toContain("padding: clamp(10px, 2vh, 20px) 22px");
    expect(AUTH_CSS).toContain("padding: 8px 22px");
    expect(AUTH_CSS).toContain("padding: 10px 16px 14px");
    expect(AUTH_CSS).toContain("padding: 4px 16px 6px");
    expect(AUTH_CSS).not.toContain("clamp(16px, 3vw, 40px)");
    expect(AUTH_CSS).not.toContain("clamp(12px, 2.4vw, 32px)");
    // card design preserved: the 865px viewport-fit card is untouched
    expect(rule0(".auth-frame")).toContain("max-width: 865px");
  });

  it("is token-only: no colour literals, no cream, only allowed var() groups", () => {
    expect(AUTH_CSS).not.toMatch(HEX_LITERAL);
    expect(AUTH_CSS).not.toMatch(FUNCTION_COLOUR);
    expect(AUTH_CSS).not.toMatch(NAMED_COLOUR);
    expect(AUTH_CSS).not.toContain("--colors-cream");
    expect(AUTH_CSS).toContain("var(--colors-accent)");
    expect(AUTH_CSS).toContain("var(--colors-on-accent)");
    const vars = AUTH_CSS.match(/var\(--[\w-]+\)/g) ?? [];
    expect(vars.length).toBeGreaterThan(30);
    for (const variable of vars) {
      expect(variable).toMatch(/^var\(--(?:colors|spacing|radius|shadows|motion|type|fonts)-/);
    }
    for (const mix of AUTH_CSS.match(/color-mix\([^)]*\)/g) ?? []) {
      expect(mix).toMatch(/var\(--colors-/);
      expect(mix).not.toMatch(FUNCTION_COLOUR);
      expect(mix).not.toMatch(HEX_LITERAL);
    }
  });

  it("draws no divider lines: only UA `border: 0` resets and the labelled input borders", () => {
    const offenders: string[] = [];
    const allowedInput: string[] = [];
    const blockPattern = /([^{}]+)\{([^{}]*)\}/g;
    let match = blockPattern.exec(AUTH_CSS);
    while (match !== null) {
      const selector = match[1].trim().replace(/\s+/g, " ");
      for (const raw of match[2].split(";")) {
        const decl = raw.trim().replace(/\s+/g, " ");
        if (!BORDER_DECLARATION.test(decl)) continue;
        if (/^border\s*:\s*0$/.test(decl)) continue;
        if (/^\.auth-control input(?::hover|:focus-visible|\[aria-invalid="true"\])?$/.test(selector)) {
          allowedInput.push(`${selector} { ${decl.slice(0, 40)} }`);
          continue;
        }
        offenders.push(`${selector} { ${decl} }`);
      }
      match = blockPattern.exec(AUTH_CSS);
    }
    expect(offenders).toEqual([]);
    expect(allowedInput.map((entry) => entry.split(" { ")[0])).toEqual([
      ".auth-control input",
      ".auth-control input:hover",
      ".auth-control input:focus-visible",
      '.auth-control input[aria-invalid="true"]',
    ]);
    expect(AUTH_CSS).not.toContain("<hr");
    expect(AUTH_CSS).not.toContain("drop-shadow");
    expect(AUTH_CSS).not.toContain("box-shadow: 0 0 0 1px");
  });

  it("has no keyframes, no animation, no external assets; transitions only", () => {
    expect(AUTH_CSS).not.toContain("@keyframes");
    expect(AUTH_CSS).not.toMatch(/(^|[;\s{])animation\s*:/);
    expect(AUTH_CSS).not.toMatch(/(^|[;\s{])animation-name\s*:/);
    expect(AUTH_CSS).not.toContain("url(");
    expect(AUTH_CSS).not.toContain("@import");
    expect(AUTH_CSS).not.toContain("@font-face");
    expect((AUTH_CSS.match(/transition:/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect((AUTH_CSS.match(/\{/g) ?? []).length).toBe((AUTH_CSS.match(/\}/g) ?? []).length);
  });

  it("implements the approved mockup card, panel, button and type treatment", () => {
    const rule = (selector: string) =>
      AUTH_CSS.match(
        new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{[^}]*\\}`),
      )?.[0] ?? "";
    // Mobile-first stacked card; the 865px frame + split live in the 761px block.
    expect(rule(".auth-card")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(".auth-frame")).toContain("max-width: 865px");
    expect(rule(".auth-media")).toContain("background: var(--colors-title)");
    expect(rule(".auth-media")).toContain("min-height: 72px");
    expect(rule(".auth-media-img")).toContain("object-fit: cover");
    expect(rule(".auth-media-shade")).toContain("linear-gradient");
    expect(AUTH_CSS).toContain("to bottom");
    // Mockup: ONE solid burgundy pill, no gradient, no arrow cells.
    expect(rule(".auth-submit")).toContain("background: var(--colors-accent)");
    expect(rule(".auth-submit")).toContain("border-radius: var(--radius-pill)");
    expect(rule(".auth-submit")).toContain("border: 0");
    expect(rule(".auth-submit")).toContain("display: flex");
    expect(AUTH_CSS).not.toContain("auth-submit-arrow");
    expect(AUTH_CSS).not.toContain("linear-gradient(\n    135deg");
    expect(rule(".auth-link")).toContain("min-height: 44px");
    expect(rule(".auth-check")).toContain("min-height: 44px");
    expect(rule(".auth-check input")).toContain("accent-color: var(--colors-accent)");
    expect(rule(".auth-control input")).toContain("border-radius: 14px");
    expect(rule(".auth-control input")).toContain("border: 1.5px solid color-mix(");
    expect(rule(".auth-pw-toggle")).toContain("min-width: 44px");
    expect(rule(".auth-pw-toggle")).toContain("border: 0");
    expect(rule(".auth-progress-seg")).toContain("height: 4px");
    expect(rule(".auth-progress-seg.is-active")).toContain("background: var(--colors-ink)");
    expect(rule(".auth-backdrop-img")).toContain("filter: blur(");
    expect(rule(".auth-alert")).toContain("color-mix(in srgb, var(--colors-title)");
    expect(rule(".auth-terms")).toContain("background: var(--colors-tile)");
    // mockup type scale: 16px inputs, 14px links
    expect(rule(".auth-control input")).toContain("font-size: 1rem");
    expect(rule(".auth-link")).toContain("font-size: 0.875rem");
    expect(rule(".auth-back")).toContain("border: 0");
    expect(AUTH_CSS).toContain(".auth-submit:disabled,");
    expect(AUTH_CSS).toContain("opacity: 0.55");
  });

  it("keeps burgundy ONLY on the primary button and the checkbox (auth-mockup-v2 colour rule)", () => {
    const blocks: Array<[string, string]> = [];
    const blockPattern = /([^{}]+)\{([^{}]*)\}/g;
    let match = blockPattern.exec(AUTH_CSS);
    while (match !== null) {
      blocks.push([match[1].trim().replace(/\s+/g, " "), match[2]]);
      match = blockPattern.exec(AUTH_CSS);
    }
    const offenders: string[] = [];
    for (const [selector, body] of blocks) {
      if (!body.includes("var(--colors-accent)")) continue;
      if (/^\.auth-submit(?::[a-z-]+)?$/.test(selector) || selector === ".auth-check input") continue;
      offenders.push(selector);
    }
    expect(offenders).toEqual([]);
    expect((AUTH_CSS.match(/var\(--colors-accent\)/g) ?? []).length).toBe(3); // submit bg, hover shadow, checkbox
  });

  it("keeps visible focus styles and reduced-motion reliance on designCss()", () => {
    expect(AUTH_CSS).toContain(".auth-control input:focus-visible");
    expect(AUTH_CSS).toContain("box-shadow: 0 0 0 4px color-mix(in srgb, var(--colors-title) 6%, transparent)");
    expect(AUTH_CSS).toContain(".auth-submit:focus-visible");
    expect(AUTH_CSS).toContain(".auth-back:focus-visible");
    expect(AUTH_CSS).toContain(".auth-link:focus-visible");
    expect(AUTH_CSS).toContain(".auth-pw-toggle:focus-visible");
    expect(AUTH_CSS).toContain(".rules-dialog-close:focus-visible");
    // Focus rings are neutral (burgundy stays on the primary button only).
    expect(AUTH_CSS).toContain("outline: 2px solid var(--colors-title)");
    expect(AUTH_CSS).not.toContain("outline: 2px solid var(--colors-accent)");
  });

  it("is responsive: stacked below the mockup's 760px split, image-wider-than-form from 761px, no forced min-height", () => {
    expect(AUTH_CSS).toContain("@media (min-width: 761px)");
    expect(AUTH_CSS).toContain("@media (min-width: 600px)");
    const desktop = AUTH_CSS.slice(AUTH_CSS.indexOf("@media (min-width: 761px)"));
    expect(desktop).toContain("grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.92fr)");
    expect(desktop).toContain("font-size: 32px");
    expect(desktop).toContain("max-height: calc(100dvh - 88px)");
    expect(AUTH_CSS).not.toContain("min-height: 640px");
    expect(AUTH_CSS).not.toContain("@media (min-width: 900px)");
    const base = AUTH_CSS.slice(0, AUTH_CSS.indexOf("@media"));
    expect(base).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(base).toContain("min-height: 72px");
  });

  it("implements Michael's hard rule: the card is capped to the viewport and the form scrolls INSIDE the panel", () => {
    expect(AUTH_CSS).toContain("body.auth-shell .app-main > main");
    expect(AUTH_CSS).toContain("min-height: 100dvh");
    // Card never taller than the viewport at any size (mockup cap).
    expect((AUTH_CSS.match(/max-height: calc\(100dvh - \d+px\)/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(rule0(".auth-card")).toContain("max-height: calc(100dvh - 96px)");
    expect(rule0(".auth-card")).toContain("overflow: hidden");
    expect(rule0(".auth-panel")).toContain("overflow-y: auto");
    expect(rule0(".auth-panel")).toContain("min-height: 0");
    expect(rule0(".auth-media")).toContain("overflow: hidden");
    expect(rule0(".auth-card")).toContain("max-height: calc(100dvh - 96px)");
    expect(rule0(".auth-submit")).toContain("min-height: 52px");
  });

  it("keeps the height-aware compact queries and the short-mobile banner drop (Supplements 1 & 2)", () => {
    expect(AUTH_CSS).toContain("@media (min-width: 761px) and (max-height: 860px)");
    expect(AUTH_CSS).toContain("@media (max-width: 599px) and (max-height: 760px)");
    const shortMobile = AUTH_CSS.slice(AUTH_CSS.indexOf("@media (max-width: 599px) and (max-height: 760px)"));
    expect(shortMobile).toContain(".auth-media {\n    display: none;");
    expect(shortMobile).toContain("min-height: 44px");
    expect(shortMobile).toContain("max-height: calc(100dvh - 72px)");
  });

  it("styles the 3-step controls and the dialog: inner-only scroll, fixed header, 44px close button", () => {
    expect(AUTH_CSS).toContain(".auth-step {\n  display: none;");
    expect(AUTH_CSS).toContain(".auth-step.is-active {\n  display: grid;\n}");
    expect(AUTH_CSS).toContain('.auth-signup[data-enhanced="true"] .auth-submit[data-step-next]');
    expect(AUTH_CSS).toContain('.auth-signup[data-enhanced="true"] .auth-back[data-step-prev]');
    expect(AUTH_CSS).toContain('.auth-signup:not([data-enhanced="true"]) .rules-dialog-close');
    expect(AUTH_CSS).not.toContain('.auth-signup:not([data-enhanced="true"]) .rules-dialog {');
    expect(AUTH_CSS).toContain('.rules-dialog:target');
    expect(AUTH_CSS).toContain(".rules-dialog {\n  width: min(720px, calc(100vw - 24px));");
    expect(AUTH_CSS).toContain("max-height: calc(100dvh - 24px)");
    expect(AUTH_CSS).toContain("overflow-y: auto");
    expect(AUTH_CSS).toContain("overscroll-behavior: contain");
    const head = AUTH_CSS.slice(AUTH_CSS.indexOf(".rules-dialog-head {"), AUTH_CSS.indexOf(".rules-dialog-title {"));
    expect(head).toContain("flex: none");
    expect(head).toContain("justify-content: space-between");
    const close = AUTH_CSS.slice(AUTH_CSS.indexOf(".rules-dialog-close {"), AUTH_CSS.indexOf(".rules-dialog-close:hover"));
    expect(close).toContain("width: 44px");
    expect(close).toContain("height: 44px");
    expect(AUTH_CSS).toContain(".auth-step .auth-notice {\n  margin: 0;\n}");
    expect(AUTH_CSS).toContain(".rules-dialog::backdrop");
    expect(AUTH_CSS).toContain("overflow-wrap: anywhere");
  });

  it("points at the R2 tower image on the public-media origin only (never bundled)", () => {
    expect(AUTH_PUBLIC_MEDIA_ORIGIN).toBe("https://public-media.essexfr.org");
    expect(AUTH_TOWER_IMAGE).toBe(
      "https://public-media.essexfr.org/media/astro-public/community/strauss-western-signin-unsplash.webp",
    );
    expect(AUTH_MEDIA.signIn).toBe(AUTH_TOWER_IMAGE);
    expect(AUTH_MEDIA.signUp).toBe(AUTH_TOWER_IMAGE);
    expect(AUTH_CSS).not.toContain("url(");
    expect(mainOf(renderSignInPage())).not.toContain("data:image");
  });
});
