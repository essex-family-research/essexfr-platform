// Render, copy, CSP and CSS-hygiene tests for the v50 auth pages
// (OpenSpec add-auth-pages AUTH-R1…R7 and signup-three-steps SIGNUP-R1…R6,
// AUTHFIT-R1, FORGOT-R1). Legacy (V50_SHELL=off) rendering lives in
// wall.test.ts golden fixtures.

import { describe, expect, it } from "vitest";
import {
  AUTH_CSS,
  AUTH_MEDIA,
  AUTH_PUBLIC_MEDIA_ORIGIN,
  EMAIL_INVALID_ERROR,
  FORGOT_FAILED_ERROR,
  FORGOT_RATE_LIMIT_ERROR,
  FORGOT_SENT_NOTICE,
  FORGOT_UNAVAILABLE_MESSAGE,
  renderForgotPasswordPage,
  renderSignInPage,
  renderSignUpPage,
  SIGNIN_FIELDS_ERROR,
  SIGNIN_GENERIC_ERROR,
  SIGNIN_RATE_LIMIT_ERROR,
  SIGNUP_ADDRESS_ERROR,
  SIGNUP_CLIENT_MESSAGES,
  SIGNUP_CREATED_NOTICE,
  SIGNUP_FIELDS_ERROR,
  SIGNUP_INVITE_ERROR,
  SIGNUP_INVITE_NOTICE,
  SIGNUP_NAME_ERROR,
  SIGNUP_PASSWORD_ERROR,
  SIGNUP_PASSWORD_MATCH_ERROR,
  SIGNUP_RATE_LIMIT_ERROR,
  SIGNUP_REJECTED_ERROR,
  SIGNUP_TERMS_ERROR,
  SIGNUP_TERMS_FALLBACK_NAME,
  SIGNUP_NOSCRIPT_CSS,
  SIGNUP_TERMS_PREFIX,
  SIGNUP_TERMS_SUFFIX,
} from "./auth-pages";
import { SIGNUP_SCRIPT, SIGNUP_SCRIPT_HASH } from "./signup-script";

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
  const pages: Array<[string, string, number]> = [
    ["sign-in", renderSignInPage(), 1],
    ["sign-up", renderSignUpPage(), 2],
    ["forgot", renderForgotPasswordPage({ emailAvailable: false }), 1],
  ];

  it("composes the ONE shared v50 shell (public context: menubar, burger, footer, no sidebar) and auth-shell body class", () => {
    for (const [name, html] of pages) {
      expect(html, name).toContain('<header class="site-header">');
      expect(html, name).toContain('class="pill-nav"');
      expect(html, name).toContain("data-menu-button");
      expect(html, name).toContain('aria-controls="mobile-menu"');
      expect(html, name).toContain("id=\"mobile-menu\"");
      expect(html, name).toContain('<footer class="site-footer">');
      expect(html, name).not.toContain("<aside");
      expect(html, name).toContain('<meta name="robots" content="noindex, nofollow">');
      expect(html, name).toContain('<body class="site site--public auth-shell">');
      expect(html, name).not.toMatch(/\son(?:click|input|submit|change|load)=/i);
      expect(html, name).not.toContain("javascript:");
    }
  });

  it("emits only the allowed inline scripts (shell on all; signup script on /wall/signup only)", () => {
    for (const [name, html, expected] of pages) {
      expect(scriptCount(html), name).toBe(expected);
    }
    const signup = renderSignUpPage();
    expect(signup).toContain(`<script>${SIGNUP_SCRIPT}</script>`);
    expect(signup.indexOf("<script>")).toBeLessThan(signup.lastIndexOf("<script>"));
    expect(renderSignInPage()).not.toContain(SIGNUP_SCRIPT);
    expect(renderForgotPasswordPage({ emailAvailable: false })).not.toContain(SIGNUP_SCRIPT);
  });

  it("uses the approved v50 menubar, never the reference's old one", () => {
    const html = renderSignInPage();
    const start = html.indexOf('<nav class="pill-nav"');
    const nav = html.slice(start, html.indexOf("</nav>", start));
    for (const label of ["Home", "Collections", "Learning", "Mysteries", "Community"]) {
      expect(nav, label).toContain(`>${label}`);
    }
    expect(nav).not.toContain("Wills");
    expect(nav).not.toContain("Maps");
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
      expect(main, name).toMatch(/<img class="auth-media-img" src="https:\/\/public-media\.essexfr\.org\/media\/astro-public\/home\/[a-z0-9-]+\.(?:jpg|webp)" alt="" decoding="async">/);
      expect(main, name).toMatch(/<img class="auth-backdrop-img" src="https:\/\/public-media\.essexfr\.org\/media\/astro-public\/home\/[a-z0-9-]+\.(?:jpg|webp)" alt="">/);
    }
  });

  it("uses white eyebrows (never red) and the shared left-panel structure", () => {
    const html = renderSignInPage();
    const main = mainOf(html);
    expect(main).toContain('<div class="auth-media-top"><p class="auth-eyebrow">Essex Family Research</p></div>');
    expect(main).toContain('<p class="auth-eyebrow">Community</p>');
    const css = AUTH_CSS.match(/\.auth-eyebrow \{[^}]*\}/)?.[0] ?? "";
    expect(css).toContain("color: var(--colors-on-accent)");
    expect(css).toContain("text-transform: uppercase");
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
    expect(main).toContain('<h1 class="auth-title">Welcome back</h1>');
    expect(main).toContain('<p class="auth-subtitle">Welcome back! Please enter your details.</p>');
    expect(main).toContain('<p class="auth-headline">Your research, together.</p>');
    expect(main).toContain(
      '<p class="auth-lead">Return to your documents, research partners and private rooms — exactly where you left them.</p>',
    );
    expect(main).toContain(AUTH_MEDIA.signIn);
  });

  it("renders the labelled fields with the right autocomplete and icons", () => {
    expect(main).toContain('<label for="login-email">Email</label>');
    expect(main).toContain('id="login-email" name="email" type="email" autocomplete="email" placeholder="Enter your email" required maxlength="254" spellcheck="false" inputmode="email"');
    expect(main).toContain('<label for="login-password">Password</label>');
    expect(main).toContain('id="login-password" name="password" type="password" autocomplete="current-password" placeholder="Enter your password" required maxlength="128"');
    expect((main.match(/<span class="auth-icon" aria-hidden="true"><svg /g) ?? []).length).toBe(2);
  });

  it("renders the Remember me checkbox (checked, real field) and Forgot password link", () => {
    expect(main).toContain('<label class="auth-check" for="login-remember"><input id="login-remember" type="checkbox" name="rememberMe" value="on" checked aria-describedby="login-remember-hint"><span>Remember me</span></label>');
    expect(main).toContain('<a class="auth-link" href="/wall/forgot">Forgot password</a>');
    expect(main).toContain("Stay signed in on this device for up to 12 hours.");
  });

  it("renders the centred pill Sign in button with the arrow at the right edge and the footer link", () => {
    expect(main).toContain('<button class="auth-submit" type="submit"><span class="auth-submit-spacer" aria-hidden="true"></span><span class="auth-submit-label">Sign in</span><span class="auth-submit-arrow" aria-hidden="true"><svg ');
    expect(main).toContain('<p class="auth-footer">Don\'t have an account? <a class="auth-link" href="/wall/signup">Sign up</a></p>');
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

describe("renderSignUpPage — Create account, real 3-step flow (SIGNUP-R1…R3)", () => {
  const html = renderSignUpPage();
  const main = mainOf(html);
  const step1 = stepOf(main, 1);
  const step2 = stepOf(main, 2);
  const step3 = stepOf(main, 3);

  it("renders the approved title, subtitle, progress bar and left panel copy", () => {
    expect(html).toContain("<title>Create account — Essex Family Research</title>");
    expect(main).toContain('<h1 class="auth-title">Create account</h1>');
    expect(main).toContain('<p class="auth-subtitle">Three short steps. Private by default.</p>');
    expect(main).toContain('<div class="auth-progress" role="progressbar" aria-label="Step 1 of 3" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span><span class="auth-progress-seg"></span></div>');
    expect(main).toContain('<p class="auth-headline">Start with one surname.</p>');
    expect(main).toContain(
      '<p class="auth-lead">Create a private research home, find people researching near your families, and preserve the evidence that matters.</p>',
    );
    expect(main).toContain(AUTH_MEDIA.signUp);
  });

  it("has ONE form with three ordered step sections; steps are visible without JS (no hidden attr server-side)", () => {
    expect((main.match(/<form\b/g) ?? []).length).toBe(1);
    expect(main).toContain('<form class="auth-form auth-signup" method="post" action="/wall/signup" autocomplete="on" data-signup-steps>');
    expect((main.match(/<section class="auth-step/g) ?? []).length).toBe(3);
    expect(main.indexOf('data-step="1"')).toBeLessThan(main.indexOf('data-step="2"'));
    expect(main.indexOf('data-step="2"')).toBeLessThan(main.indexOf('data-step="3"'));
    expect(main).toContain('<section class="auth-step is-active" data-step="1">');
    for (const step of [step1, step2, step3]) {
      const openTag = step.slice(0, step.indexOf(">"));
      expect(openTag).not.toContain("hidden");
    }
    expect(main).toContain('<p class="auth-sr-only" aria-live="polite" data-step-status></p>');
  });

  it("Step 1: Full Name + Address (required, correct autocomplete) + Continue", () => {
    expect(step1).toContain('<label for="signup-name">Full Name</label>');
    expect(step1).toContain('id="signup-name" name="name" type="text" autocomplete="name" placeholder="Enter your full name" required maxlength="100" aria-describedby="signup-name-error"');
    expect(step1).toContain('<label for="signup-address">Address</label>');
    expect(step1).toContain('id="signup-address" name="address" type="text" autocomplete="street-address" placeholder="Enter your address" required maxlength="200" aria-describedby="signup-address-error"');
    expect(step1).toContain('<p class="auth-error" id="signup-name-error" role="alert" hidden></p>');
    expect(step1).toContain('<p class="auth-error" id="signup-address-error" role="alert" hidden></p>');
    expect(step1).toContain('<button class="auth-submit" type="button" data-step-next data-next-step="1">');
    expect(step1).toContain('<span class="auth-submit-label">Continue</span>');
    expect(step1).not.toContain('type="submit"');
  });

  it("Step 2: invite notice, Invite code, Email, Password + hint, Re-enter Password, Back + Continue", () => {
    expect(step2).toContain(SIGNUP_INVITE_NOTICE);
    expect(SIGNUP_INVITE_NOTICE).toBe(
      "Essex Family Research is invite-only while we beta test. If you have an invitation, enter your invite code.",
    );
    expect(step2).toContain('<label for="signup-invite">Invite code</label>');
    expect(step2).toContain('id="signup-invite" name="inviteCode" type="text" autocomplete="off" placeholder="Enter your invite code" required maxlength="64" spellcheck="false" aria-describedby="signup-invite-error"');
    expect(step2).toContain('<label for="signup-email">Email</label>');
    expect(step2).toContain('id="signup-email" name="email" type="email" autocomplete="email" placeholder="Enter your email" required maxlength="254" spellcheck="false" aria-describedby="signup-email-error" inputmode="email"');
    expect(step2).toContain('<label for="signup-password">Password</label>');
    expect(step2).toContain('id="signup-password" name="password" type="password" autocomplete="new-password" placeholder="Create a password" required minlength="12" maxlength="128" aria-describedby="signup-password-hint signup-password-error"');
    expect(step2).toContain('<p class="auth-hint" id="signup-password-hint">Use at least 12 characters. A long passphrase is easiest to remember.</p>');
    expect(step2).toContain('<label for="signup-password-confirm">Re-enter Password</label>');
    expect(step2).toContain('id="signup-password-confirm" name="passwordConfirm" type="password" autocomplete="new-password" placeholder="Re-enter your password" required maxlength="128" aria-describedby="signup-password-confirm-error"');
    expect(step2).toContain('<button class="auth-back" type="button" data-step-prev>Back</button>');
    expect(step2).toContain('data-step-next data-next-step="2"');
    expect(step2).not.toContain('type="submit"');
    expect((step2.match(/<span class="auth-icon" aria-hidden="true"><svg /g) ?? []).length).toBe(4);
  });

  it("Step 3: ONE required checkbox with the EXACT sentence and a Community Rules trigger", () => {
    expect((step3.match(/type="checkbox"/g) ?? []).length).toBe(1);
    expect(step3).toContain('<input id="signup-terms" type="checkbox" name="termsAccepted" value="on" required aria-describedby="signup-terms-error">');
    expect(step3).toContain(`<span class="auth-terms-text">By checking this box, I, <span data-terms-name>your full name</span>, agree to the Terms of Service and Community Rules. I understand that Archive Materials are for my personal research only, and that I must not post pornographic material, advertising, or material copied from subscription services, books or archives. Content that breaches the Terms may be removed without prior notice.</span>`);
    // Exact sentence after whitespace normalisation, with the fallback name.
    const sentence = normalise(`${SIGNUP_TERMS_PREFIX}${SIGNUP_TERMS_FALLBACK_NAME}${SIGNUP_TERMS_SUFFIX}`);
    expect(sentence).toBe(
      "By checking this box, I, your full name, agree to the Terms of Service and Community Rules. I understand that Archive Materials are for my personal research only, and that I must not post pornographic material, advertising, or material copied from subscription services, books or archives. Content that breaches the Terms may be removed without prior notice.",
    );
    // Only Community Rules is a link/button trigger in the sentence area; no Terms link invented.
    expect(step3).toContain('<a class="auth-link auth-rules-trigger" href="#community-rules" data-rules-open aria-haspopup="dialog" aria-controls="community-rules">Community Rules</a>');
    expect(step3).not.toMatch(/href="[^"]*"[^>]*>Terms of Service/);
    expect(step3).not.toContain("auth-terms-link");
    expect(step3).toContain('<p class="auth-error" id="signup-terms-error" role="alert" hidden></p>');
    expect(step3).toContain('<span class="auth-submit-label">Create account</span>');
    expect(step3).toContain('data-signup-submit');
    expect(step3).toContain('<button class="auth-back" type="button" data-step-prev>Back</button>');
  });

  it("Step 3 embeds the full verbatim Community Rules in a native dialog with a close button", () => {
    expect(step3).toContain('<dialog class="rules-dialog" id="community-rules" aria-labelledby="community-rules-title" data-rules-dialog>');
    expect(step3).toContain('<h2 class="rules-dialog-title" id="community-rules-title">Community Rules</h2>');
    expect(step3).toContain('data-rules-close aria-label="Close Community Rules"');
    expect(step3).toContain('type="button" data-rules-close');
    expect(step3).toContain('<div class="rules-dialog-body" tabindex="0" data-rules-body>');
    for (let n = 1; n <= 11; n += 1) {
      expect(step3, `section ${n}`).toContain(`${n}. `);
    }
    expect(step3).toContain("Last updated: Dec 26, 2026");
    expect(step3).toContain("If you believe material on the platform infringes your rights");
  });

  it("every input on Steps 1–2 has an inline role=alert error slot referenced by aria-describedby", () => {
    for (const id of [
      "signup-name",
      "signup-address",
      "signup-invite",
      "signup-email",
      "signup-password",
      "signup-password-confirm",
    ]) {
      expect(main, id).toContain(`aria-describedby="${id === "signup-password" ? "signup-password-hint " : ""}${id}-error"`);
      expect(main, id).toContain(`<p class="auth-error" id="${id}-error" role="alert" hidden></p>`);
    }
  });

  it("ships the no-JS fallback styles inside <noscript> in <head> (signup only)", () => {
    expect(SIGNUP_NOSCRIPT_CSS.startsWith("<noscript><style>")).toBe(true);
    expect(SIGNUP_NOSCRIPT_CSS.endsWith("</style></noscript>")).toBe(true);
    expect(html).toContain(SIGNUP_NOSCRIPT_CSS);
    expect(html.indexOf(SIGNUP_NOSCRIPT_CSS)).toBeLessThan(html.indexOf("</head>"));
    expect(SIGNUP_NOSCRIPT_CSS).toContain(".auth-signup .rules-dialog {");
    expect(SIGNUP_NOSCRIPT_CSS).toContain("display: block;");
    expect(SIGNUP_NOSCRIPT_CSS).toContain(".auth-signup .rules-dialog-close { display: none; }");
    expect(renderSignInPage()).not.toContain(SIGNUP_NOSCRIPT_CSS);
    expect(renderForgotPasswordPage({ emailAvailable: false })).not.toContain(SIGNUP_NOSCRIPT_CSS);
  });

  it("renders the Sign in footer link and the signup script", () => {
    expect(main).toContain('<p class="auth-footer">Already have an account? <a class="auth-link" href="/wall/login">Sign in</a></p>');
    expect(html).toContain('<script>' + SIGNUP_SCRIPT + '</script>');
    expect(SIGNUP_SCRIPT_HASH).toMatch(/^[A-Za-z0-9+/]{43}=$/);
  });

  it("renders the generic invite rejection as an alert outside the steps, never as success", () => {
    // add-invite-code-signup: ONE generic rejection message for wrong/expired/
    // used/revoked/email-mismatched codes and duplicate email (no enumeration).
    const rejected = renderSignUpPage({ error: SIGNUP_REJECTED_ERROR });
    const rejectedMain = mainOf(rejected);
    const alertAt = rejectedMain.indexOf('<div class="auth-alert" role="alert">');
    expect(alertAt).toBeGreaterThanOrEqual(0);
    expect(alertAt).toBeLessThan(rejectedMain.indexOf('data-step="1"'));
    expect(rejected).toContain("Account not created.");
    expect(rejected).toContain("No account was created and nothing you entered was saved.");
    expect(rejected).not.toMatch(/welcome|account created!|email sent|already registered|expired|revoked/i);
    expect(SIGNUP_REJECTED_ERROR).toBe(
      "Account not created. The invite code or email could not be accepted. No account was created and nothing you entered was saved.",
    );
    expect(SIGNUP_RATE_LIMIT_ERROR).toContain("Wait a minute");
    expect(SIGNUP_CREATED_NOTICE).toBe("Account created. Sign in with your email and password.");
  });

  it("pins the canonical validation messages and client/server parity", () => {
    expect(SIGNUP_NAME_ERROR).toBe("Enter your full name.");
    expect(SIGNUP_ADDRESS_ERROR).toBe("Enter your address.");
    expect(SIGNUP_INVITE_ERROR).toBe("Enter your invite code.");
    expect(SIGNUP_PASSWORD_ERROR).toBe("Use a password of at least 12 characters.");
    expect(SIGNUP_PASSWORD_MATCH_ERROR).toBe("The two passwords do not match.");
    expect(SIGNUP_TERMS_ERROR).toBe("Select the box to agree to the Terms of Service and Community Rules.");
    expect(EMAIL_INVALID_ERROR).toBe("Enter a valid email address.");
    expect(SIGNUP_FIELDS_ERROR).toBe("Enter your full name, address, invite code, email and password, then try again.");
    expect(SIGNUP_CLIENT_MESSAGES).toEqual({
      name: SIGNUP_NAME_ERROR,
      address: SIGNUP_ADDRESS_ERROR,
      invite: SIGNUP_INVITE_ERROR,
      email: EMAIL_INVALID_ERROR,
      password: SIGNUP_PASSWORD_ERROR,
      confirm: SIGNUP_PASSWORD_MATCH_ERROR,
      terms: SIGNUP_TERMS_ERROR,
    });
    for (const message of Object.values(SIGNUP_CLIENT_MESSAGES)) {
      expect(SIGNUP_SCRIPT).toContain(JSON.stringify(message).slice(1, -1));
    }
  });

  it("never puts user input into the server-rendered terms sentence", () => {
    // The server always renders the fallback; the typed name is written by JS only.
    expect(html).not.toContain("<img src=x onerror");
    expect(main).toContain('<span data-terms-name>your full name</span>');
    expect(main).not.toContain("<span data-terms-name><");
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
    expect(main).toContain('<label for="forgot-email">Email</label>');
    expect(main).toContain('id="forgot-email" name="email" type="email" autocomplete="email" placeholder="Enter your email" required maxlength="254" spellcheck="false" inputmode="email"');
    expect(main).toContain('<span class="auth-submit-label">Send reset link</span>');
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
      SIGNUP_REJECTED_ERROR,
      SIGNUP_CREATED_NOTICE,
      SIGNUP_RATE_LIMIT_ERROR,
      SIGNUP_FIELDS_ERROR,
      SIGNUP_NAME_ERROR,
      SIGNUP_ADDRESS_ERROR,
      SIGNUP_INVITE_ERROR,
      SIGNUP_PASSWORD_ERROR,
      SIGNUP_PASSWORD_MATCH_ERROR,
      SIGNUP_TERMS_ERROR,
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

describe("AUTH_CSS hygiene", () => {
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

  it("implements the approved card, panel, button and type treatment", () => {
    const rule = (selector: string) =>
      AUTH_CSS.match(
        new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{[^}]*\\}`),
      )?.[0] ?? "";
    expect(rule(".auth-card")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(AUTH_CSS).toContain("border-radius: 32px");
    expect(rule(".auth-media")).toContain("background: var(--colors-title)");
    expect(rule(".auth-media-img")).toContain("object-fit: cover");
    expect(rule(".auth-media-shade")).toContain("linear-gradient");
    expect(AUTH_CSS).toContain("to bottom");
    expect(rule(".auth-submit")).toContain("linear-gradient");
    expect(rule(".auth-submit")).toContain("border-radius: var(--radius-pill)");
    expect(rule(".auth-submit")).toContain("border: 0");
    expect(rule(".auth-submit-arrow")).toContain("width: 44px");
    expect(rule(".auth-link")).toContain("min-height: 44px");
    expect(rule(".auth-check")).toContain("min-height: 44px");
    expect(rule(".auth-check input")).toContain("accent-color: var(--colors-accent)");
    expect(rule(".auth-control input")).toContain("border-radius: 12px");
    expect(rule(".auth-control input")).toContain("border: 1px solid color-mix(");
    expect(rule(".auth-icon")).toContain("color: var(--colors-accent)");
    expect(rule(".auth-progress-seg")).toContain("height: 5px");
    expect(rule(".auth-progress-seg.is-active")).toContain("background: var(--colors-accent)");
    expect(rule(".auth-backdrop-img")).toContain("filter: blur(");
    expect(rule(".auth-alert")).toContain("color-mix(in srgb, var(--colors-accent)");
    // larger body type for older researchers (≥ 17px inputs/labels/links base)
    expect(rule(".auth-control input")).toContain("font-size: 1.0625rem");
    expect(rule(".auth-field label")).toContain("font-size: 1.0625rem");
    expect(rule(".auth-link")).toContain("font-size: 1.0625rem");
    expect(rule(".auth-back")).toContain("border: 0");
    expect(AUTH_CSS).toContain(".auth-submit:disabled,");
    expect(AUTH_CSS).toContain("opacity: 0.55");
  });

  it("keeps visible focus styles and reduced-motion reliance on designCss()", () => {
    expect(AUTH_CSS).toContain(".auth-control input:focus-visible");
    expect(AUTH_CSS).toContain("outline: 2px solid var(--colors-accent)");
    expect(AUTH_CSS).toContain(".auth-submit:focus-visible");
    expect(AUTH_CSS).toContain(".auth-back:focus-visible");
    expect(AUTH_CSS).toContain(".rules-dialog-close:focus-visible");
    expect(AUTH_CSS).toContain("inset 0 0 0 2px var(--colors-on-accent)");
  });

  it("is responsive: stacked banner below 900px, two halves from 900px, no forced min-height", () => {
    expect(AUTH_CSS).toContain("@media (min-width: 900px)");
    expect(AUTH_CSS).toContain("@media (min-width: 600px)");
    const desktop = AUTH_CSS.slice(AUTH_CSS.indexOf("@media (min-width: 900px)"));
    expect(desktop).toContain("grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr)");
    expect(AUTH_CSS).not.toContain("min-height: 640px");
    const base = AUTH_CSS.slice(0, AUTH_CSS.indexOf("@media"));
    expect(base).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(base).toContain("min-height: clamp(84px, 14dvh, 220px)");
  });

  it("implements the viewport-fit rules (Supplements 1 & 2): auth shell, height queries, short-mobile banner drop", () => {
    expect(AUTH_CSS).toContain("body.auth-shell .app-main > main");
    expect(AUTH_CSS).toContain("min-height: 100dvh");
    expect(AUTH_CSS).toContain("@media (min-width: 900px) and (max-height: 860px)");
    expect(AUTH_CSS).toContain("@media (max-width: 599px) and (max-height: 760px)");
    const shortMobile = AUTH_CSS.slice(AUTH_CSS.indexOf("@media (max-width: 599px) and (max-height: 760px)"));
    expect(shortMobile).toContain(".auth-media {\n    display: none;");
    expect(shortMobile).toContain("min-height: 44px");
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

  it("points at the existing public-media origin only", () => {
    expect(AUTH_PUBLIC_MEDIA_ORIGIN).toBe("https://public-media.essexfr.org");
    expect(AUTH_MEDIA.signIn).toBe("https://public-media.essexfr.org/media/astro-public/home/blog-card-1280.webp");
    expect(AUTH_MEDIA.signUp).toBe("https://public-media.essexfr.org/media/astro-public/home/wills2.jpg");
  });
});
