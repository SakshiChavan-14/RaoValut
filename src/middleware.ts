import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static files, PWA assets, and SEO endpoints:
     * - _next/static, _next/image
     * - sw.js, manifest.webmanifest, offline, robots.txt, sitemap.xml
     * - icons/* and image extensions
     */
    "/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|offline|robots\\.txt|sitemap\\.xml|icons/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
