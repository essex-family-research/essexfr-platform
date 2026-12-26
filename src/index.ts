// Foundation preview shell for essexfr-platform.
// Phase 1 features land in later OpenSpec changes; this Worker only proves
// the build/deploy pipeline and must never serve production traffic.

export const SERVICE_NAME = "essexfr-platform";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

export function handleRequest(request: Request): Response {
  const url = new URL(request.url);

  if (url.pathname === "/health") {
    return Response.json(
      { status: "ok", service: SERVICE_NAME },
      { headers: SECURITY_HEADERS },
    );
  }

  if (url.pathname === "/") {
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>EssexFR Research Platform — Preview</title>
</head>
<body>
<main>
<h1>EssexFR Research Platform</h1>
<p>Public Research Blog and Personal Wall for Essex Family Research.</p>
<p>Foundation preview only. Not production.</p>
</main>
</body>
</html>`;
    return new Response(html, {
      headers: { ...SECURITY_HEADERS, "Content-Type": "text/html; charset=utf-8" },
    });
  }

  return Response.json(
    { error: "not_found", service: SERVICE_NAME },
    { status: 404, headers: SECURITY_HEADERS },
  );
}

export default {
  fetch(request: Request): Response {
    return handleRequest(request);
  },
};
