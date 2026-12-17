import { NextResponse, type NextRequest } from "next/server";

// Admin only: HTTP basic auth (any username, password = ADMIN_PASSWORD). Everything else is public.
// Kept as edge `middleware` rather than Next 16 `proxy`: proxy is Node-only, which OpenNext
// on Cloudflare supports only experimentally.
export function middleware(req: NextRequest) {
  const pass = process.env.ADMIN_PASSWORD;
  const header = req.headers.get("authorization") ?? "";
  let given = "";
  try {
    given = atob(header.replace(/^Basic /, "")).split(":").slice(1).join(":");
  } catch {}
  if (!pass || given !== pass) {
    return new NextResponse("Admin only", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="ywc-admin"' } });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
