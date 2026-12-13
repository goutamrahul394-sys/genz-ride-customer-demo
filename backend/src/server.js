import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import pg from "pg";
import { initializeApp, cert, getApps } from "firebase-admin/app";
import bookingsRouter from "./routes/bookings.js";
import faresRouter from "./routes/fares.js";

const { Pool } = pg;
const app = express();
const port = Number(process.env.PORT || 8080);
const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5500")
  .split(",").map(value => value.trim()).filter(Boolean);

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("ORIGIN_NOT_ALLOWED"));
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key"]
}));
app.use(express.json({ limit: "32kb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: "draft-8", legacyHeaders: false }));

let db;
if (process.env.DATABASE_URL) {
  db = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.PG_POOL_MAX || 5),
    ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: true },
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000
  });
  app.locals.db = db;
}

if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  if (!getApps().length) initializeApp({ credential: cert(serviceAccount) });
}

app.get("/api/health", async (_req, res) => {
  let database = "not_configured";
  if (db) {
    try { await db.query("SELECT 1"); database = "connected"; }
    catch { database = "unavailable"; }
  }
  const ready = Boolean(db && getApps().length && database === "connected");
  res.status(ready ? 200 : 503).json({
    service: "GENZ RIDE API",
    status: ready ? "ready" : "setup_required",
    database,
    firebaseAuth: getApps().length > 0,
    paidRidesEnabled: process.env.PAID_RIDES_ENABLED === "true",
    timestamp: new Date().toISOString()
  });
});

app.get("/api/config", (_req, res) => {
  res.json({
    brand: "GENZ RIDE",
    tagline: "Ride Smart. Travel Easy.",
    supportedVehicles: ["AUTO", "CAR", "BOLERO"],
    bikeTaxiEnabled: false,
    currency: process.env.FARE_CURRENCY || "INR",
    paidRidesEnabled: process.env.PAID_RIDES_ENABLED === "true",
    languages: ["en", "or"],
    maps: { provider: "OpenStreetMap", attributionRequired: true }
  });
});

app.use("/api/fares", faresRouter);

app.use("/api/bookings", (req, res, next) => {
  if (!db || !getApps().length) return res.status(503).json({ error: "BACKEND_SETUP_INCOMPLETE" });
  next();
}, bookingsRouter);

app.use((_req, res) => res.status(404).json({ error: "NOT_FOUND" }));
app.use((error, _req, res, _next) => {
  if (error.message === "ORIGIN_NOT_ALLOWED") return res.status(403).json({ error: "ORIGIN_NOT_ALLOWED" });
  if (error.code === "23505") return res.status(409).json({ error: "DUPLICATE_REQUEST" });
  console.error("API_ERROR", error.message);
  res.status(500).json({ error: "INTERNAL_SERVER_ERROR" });
});

const server = app.listen(port, () => console.log(`GENZ RIDE API listening on ${port}`));
async function shutdown() {
  server.close();
  if (db) await db.end();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
