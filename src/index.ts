// Preview Worker for essexfr-platform: design-system showcase at / and
// /design-system, /health, JSON 404 elsewhere. Never production traffic.
// Entry exports ONLY the default handler (workerd rejects named exports
// that are not handlers).

import { renderShowcasePage } from "./design/render";

const SERVICE_NAME = "essexfr-platform";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

function handleRequest(request: Request): Response {
  const url = new URL(request.url);

  if (url.pathname === "/health") {
    return Response.json(
      { status: "ok", service: SERVICE_NAME },
      { headers: SECURITY_HEADERS },
    );
  }

  if (url.pathname === "/" || url.pathname === "/design-system") {
    return new Response(renderShowcasePage(), {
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
