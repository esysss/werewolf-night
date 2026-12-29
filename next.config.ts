import type { NextConfig } from "next";
const c: NextConfig = {
  poweredByHeader: false, reactStrictMode: true, serverExternalPackages: ["@electric-sql/pglite"], outputFileTracingExcludes: { "*": ["node_modules/@electric-sql/**", "art/**", ".secrets/**"] },
  headers: async () => [{ source: "/:path*", headers: [
    { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "no-referrer" }, { key: "X-Frame-Options", value: "DENY" },
    { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" }, { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ] }],
};
export default c;
