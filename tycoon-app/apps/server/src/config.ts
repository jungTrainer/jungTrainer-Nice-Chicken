import { googleVerifier, mockVerifier, type PurchaseVerifier } from "./purchases.ts";

export function loadConfig(env: Record<string, string | undefined>) {
  const production = env["NODE_ENV"] === "production";
  const need = (k: string) => { const v = env[k]; if (!v) throw new Error(`환경 변수 ${k}가 필요합니다.`); return v; };
  if (production && env["ALLOW_MOCK_PURCHASES"]) throw new Error("운영에서는 ALLOW_MOCK_PURCHASES를 켤 수 없습니다.");
  const verifiers: Record<string, PurchaseVerifier> = {};
  if (env["GOOGLE_PACKAGE_NAME"]) verifiers["google"] = googleVerifier({
    packageName: env["GOOGLE_PACKAGE_NAME"], clientEmail: need("GOOGLE_CLIENT_EMAIL"), privateKey: need("GOOGLE_PRIVATE_KEY").replaceAll("\\n", "\n"),
  });
  if (!production && env["ALLOW_MOCK_PURCHASES"] === "1") verifiers["mock"] = mockVerifier;
  const port = Number(env["PORT"] ?? 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT 값이 올바르지 않습니다.");
  return {
    port, databaseUrl: need("DATABASE_URL"), poolSize: Number(env["DB_POOL"] ?? 10), verifiers,
    origins: (env["CORS_ORIGINS"] ?? "http://localhost:5173").split(",").map((s) => s.trim()).filter(Boolean),
    ipHeader: env["CLIENT_IP_HEADER"] || undefined, proxyHops: Math.max(1, Number(env["TRUSTED_PROXY_HOPS"]) || 1), internalKey: env["INTERNAL_KEY"],
  };
}
