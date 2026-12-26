// Preview Worker for essexfr-platform: design-system showcase at / and
// /design-system, /health, the owner-only Personal Wall at /wall, and JSON 404
// elsewhere. Never production traffic. Entry exports ONLY the default handler
// (workerd rejects named exports that are not handlers).

import { handleRequest } from "./app";
import type { Env } from "./env";

export default {
  fetch(request: Request, env?: Env): Promise<Response> {
    return handleRequest(request, env ?? {});
  },
};
