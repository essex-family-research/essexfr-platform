// Render, copy, CSP and CSS-hygiene tests for the v50 auth pages
// (OpenSpec add-auth-pages AUTH-R1, AUTH-R3, AUTH-R4, AUTH-R6, AUTH-R7).
// Legacy (V50_SHELL=off) rendering lives in wall.test.ts golden fixtures.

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
  SIGNUP_CLOSED_ERROR,
  SIGNUP_INVITE_NOTICE,
  SIGNUP_RATE_LIMIT_ERROR,
} from "./auth-pages";

function mainOf(html: string): string {
  return html.match(/<main id="main">([\s\S]*)<\/main>/)?.[1] ?? "";
}

function scriptCount(html: string): number {
  return (html.match(/<script\b/g) ?? []).length;
}

describe("shared reference-design rules across the three auth pages", () => {
  const pages: Array<[string, string]> = [
    ["sign-in", renderSignInPage()],
    ["sign-up", renderSignUpPage()],
    ["forgot", renderForgotPasswordPage({ emailAvailable: false })],
  ];

  it("composes the ONE shared v50 shell (public context: menubar, burger, footer, no sidebar)", () => {
    for (const [name, html] of pages) {
      expect(html, name).toContain('<header class="site-header">');
      expect(html, name).toContain('class="pill-nav"');
      expect(html, name).toContain("data-menu-button");
      expect(html, name).toContain('aria-controls="mobile-menu"');
      expect(html, name).toContain("id=\"mobile-menu\"");
      expect(html, name).toContain('<footer class="site-footer">');
      expect(html, name).not.toContain("<aside");
      expect(html, name).toContain('<meta name="robots" content="noindex, nofollow">');
      // Only the shell script: no extra inline script, no inline handlers.
      expect(scriptCount(html), name).toBe(1);
      expect(html, name).not.toMatch(/\son(?:click|input|submit|change|load)=/i);
      expect(html, name).not.toContain("javascript:");
    }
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
      // backdrop + panel image (existing public-media assets only)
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
    // burgundy icon inside each field (Lucide-style inline SVG, aria-hidden)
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

describe("renderSignUpPage — Create account, invite-only (AUTH-R3)", () => {
  const html = renderSignUpPage();
  const main = mainOf(html);

  it("renders the approved title, subtitle, progress bar and left panel copy", () => {
    expect(html).toContain("<title>Create account — Essex Family Research</title>");
    expect(main).toContain('<h1 class="auth-title">Create account</h1>');
    expect(main).toContain('<p class="auth-subtitle">Three short steps. Private by default.</p>');
    expect(main).toContain('<div class="auth-progress" role="img" aria-label="Step 1 of 3"><span class="auth-progress-seg is-active"></span><span class="auth-progress-seg"></span><span class="auth-progress-seg"></span></div>');
    expect(main).toContain('<p class="auth-headline">Start with one surname.</p>');
    expect(main).toContain(
      '<p class="auth-lead">Create a private research home, find people researching near your families, and preserve the evidence that matters.</p>',
    );
    expect(main).toContain(AUTH_MEDIA.signUp);
  });

  it("shows the invite-only notice and no step navigation or links inside the progress bar", () => {
    expect(main).toContain(SIGNUP_INVITE_NOTICE);
    expect(SIGNUP_INVITE_NOTICE).toBe(
      "Essex Family Research is invite-only while we beta test. If you have an invitation, enter your invite code.",
    );
    const progress = main.slice(main.indexOf('class="auth-progress"'), main.indexOf("</div>", main.indexOf('class="auth-progress"')));
    expect(progress).not.toContain("<a ");
    expect(progress).not.toContain("<button");
    expect(progress).not.toContain("href=");
  });

  it("renders the four labelled fields with the right names, autocomplete and password hint", () => {
    expect(main).toContain('<label for="signup-invite">Invite code</label>');
    expect(main).toContain('id="signup-invite" name="inviteCode" type="text" autocomplete="off" placeholder="Enter your invite code" required maxlength="64" spellcheck="false"');
    expect(main).toContain('<label for="signup-name">Your name</label>');
    expect(main).toContain('id="signup-name" name="name" type="text" autocomplete="name" placeholder="Enter your name" required maxlength="100"');
    expect(main).toContain('<label for="signup-email">Email</label>');
    expect(main).toContain('id="signup-email" name="email" type="email" autocomplete="email" placeholder="Enter your email" required maxlength="254" spellcheck="false" inputmode="email"');
    expect(main).toContain('<label for="signup-password">Create password</label>');
    expect(main).toContain('id="signup-password" name="password" type="password" autocomplete="new-password" placeholder="Create a password" required minlength="12" maxlength="128" aria-describedby="signup-password-hint"');
    expect(main).toContain('<p class="auth-hint" id="signup-password-hint">Use at least 12 characters. A long passphrase is easiest to remember.</p>');
    expect((main.match(/<span class="auth-icon" aria-hidden="true"><svg /g) ?? []).length).toBe(4);
  });

  it("renders the Continue button and the Sign in footer link", () => {
    expect(main).toContain('<span class="auth-submit-label">Continue</span>');
    expect(main).toContain('<p class="auth-footer">Already have an account? <a class="auth-link" href="/wall/login">Sign in</a></p>');
    expect(main).toContain('method="post" action="/wall/signup"');
  });

  it("renders the closed invite-only error as an alert, never as success", () => {
    const closed = renderSignUpPage({ error: SIGNUP_CLOSED_ERROR });
    expect(closed).toContain('class="auth-alert" role="alert"');
    expect(closed).toContain("Account not created.");
    expect(closed).toContain("No account was created and nothing you entered was saved.");
    expect(closed).not.toMatch(/welcome|account created!|email sent/i);
    expect(SIGNUP_CLOSED_ERROR).toContain("invite-only");
    expect(SIGNUP_RATE_LIMIT_ERROR).toContain("Wait a minute");
  });
});

describe("renderForgotPasswordPage — honest state (AUTH-R4)", () => {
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

  it("unavailable + submitted error keeps the honest notice and shows the alert", () => {
    const html = renderForgotPasswordPage({ emailAvailable: false, error: FORGOT_UNAVAILABLE_MESSAGE });
    const main = mainOf(html);
    expect(main).toContain('role="status"');
    expect(main).toContain('class="auth-alert" role="alert"');
    expect(main).toContain("Nothing has been sent.");
    expect(main).not.toMatch(/on its way|email sent|check your inbox/i);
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
      SIGNUP_CLOSED_ERROR,
      SIGNUP_RATE_LIMIT_ERROR,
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
// AUTH_CSS hygiene (AUTH-R7)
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
    // color-mix only ever mixes tokens / transparent / currentColor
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
        if (/^\.auth-control input(:hover|:focus-visible)?$/.test(selector)) {
          allowedInput.push(`${selector} { ${decl.slice(0, 40)} }`);
          continue;
        }
        offenders.push(`${selector} { ${decl} }`);
      }
      match = blockPattern.exec(AUTH_CSS);
    }
    expect(offenders).toEqual([]);
    // exactly the base input border + two state border-colours
    expect(allowedInput.map((entry) => entry.split(" { ")[0])).toEqual([
      ".auth-control input",
      ".auth-control input:hover",
      ".auth-control input:focus-visible",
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
    const rule = (selector: string) => AUTH_CSS.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{[^}]*\\}`))?.[0] ?? "";
    expect(rule(".auth-card")).toContain("border-radius: 32px");
    expect(rule(".auth-card")).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(rule(".auth-media")).toContain("background: var(--colors-title)");
    expect(rule(".auth-media-img")).toContain("object-fit: cover");
    expect(rule(".auth-media-shade")).toContain("linear-gradient");
    expect(AUTH_CSS).toContain("to bottom");
    expect(rule(".auth-submit")).toContain("linear-gradient");
    expect(rule(".auth-submit")).toContain("border-radius: var(--radius-pill)");
    expect(rule(".auth-submit")).toContain("min-height: 60px");
    expect(rule(".auth-submit")).toContain("border: 0");
    expect(rule(".auth-submit-arrow")).toContain("width: 44px");
    expect(rule(".auth-link")).toContain("min-height: 44px");
    expect(rule(".auth-check")).toContain("min-height: 44px");
    expect(rule(".auth-check input")).toContain("accent-color: var(--colors-accent)");
    expect(rule(".auth-control input")).toContain("min-height: 58px");
    expect(rule(".auth-control input")).toContain("border-radius: 14px");
    expect(rule(".auth-control input")).toContain("border: 1px solid color-mix(");
    expect(rule(".auth-icon")).toContain("color: var(--colors-accent)");
    expect(rule(".auth-progress-seg")).toContain("height: 5px");
    expect(rule(".auth-progress-seg.is-active")).toContain("background: var(--colors-accent)");
    expect(rule(".auth-backdrop-img")).toContain("filter: blur(");
    expect(rule(".auth-alert")).toContain("color-mix(in srgb, var(--colors-accent)");
    expect(rule(".auth-title")).toContain("font-size: clamp(2rem");
    // larger body type for older researchers (≥ 17px inputs/labels/links)
    expect(rule(".auth-control input")).toContain("font-size: 1.0625rem");
    expect(rule(".auth-field label")).toContain("font-size: 1.0625rem");
    expect(rule(".auth-footer")).toContain("font-size: 1.0625rem");
  });

  it("is responsive: stacked banner + form below 900px, two halves from 900px", () => {
    expect(AUTH_CSS).toContain("@media (min-width: 900px)");
    expect(AUTH_CSS).toContain("@media (min-width: 600px)");
    const desktop = AUTH_CSS.slice(AUTH_CSS.indexOf("@media (min-width: 900px)"));
    expect(desktop).toContain("grid-template-columns: minmax(0, 1.12fr) minmax(0, 1fr)");
    expect(desktop).toContain("min-height: 640px");
    const base = AUTH_CSS.slice(0, AUTH_CSS.indexOf("@media"));
    expect(base).toContain("grid-template-columns: minmax(0, 1fr)");
    expect(base).toContain("min-height: clamp(260px, 58vw, 360px)");
  });

  it("keeps visible focus styles and reduced-motion reliance on designCss()", () => {
    expect(AUTH_CSS).toContain(".auth-control input:focus-visible");
    expect(AUTH_CSS).toContain("outline: 2px solid var(--colors-accent)");
    expect(AUTH_CSS).toContain(".auth-submit:focus-visible");
    expect(AUTH_CSS).toContain("inset 0 0 0 2px var(--colors-on-accent)");
  });

  it("points at the existing public-media origin only", () => {
    expect(AUTH_PUBLIC_MEDIA_ORIGIN).toBe("https://public-media.essexfr.org");
    expect(AUTH_MEDIA.signIn).toBe("https://public-media.essexfr.org/media/astro-public/home/blog-card-1280.webp");
    expect(AUTH_MEDIA.signUp).toBe("https://public-media.essexfr.org/media/astro-public/home/wills2.jpg");
  });
});
