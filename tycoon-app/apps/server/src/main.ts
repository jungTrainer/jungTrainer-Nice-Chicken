import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { pgDb } from "./db.ts";
import { dbLimiter } from "./limits.ts";

const cfg = loadConfig(process.env), db = pgDb(cfg.databaseUrl, cfg.poolSize);
const log = (line: Record<string, unknown>) => console.log(JSON.stringify({ at: new Date().toISOString(), ...line }));
const app = createApp({ db, limiter: dbLimiter(db), verifiers: cfg.verifiers, origins: cfg.origins, ipHeader: cfg.ipHeader, internalKey: cfg.internalKey, log });
const server = serve({ fetch: app.fetch, port: cfg.port }, (i) => log({ level: "info", msg: "listening", port: i.port, stores: Object.keys(cfg.verifiers) }));
for (const sig of ["SIGTERM", "SIGINT"] as const) process.once(sig, () => {
  log({ level: "info", msg: "shutdown", sig });
  server.close(() => void db.close().then(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
});
