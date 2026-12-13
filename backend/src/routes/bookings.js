import { Router } from "express";
import { z } from "zod";
import { requireFirebaseUser } from "../middleware/auth.js";
import { calculateEstimate, validPoint } from "../lib/fare.js";

const router = Router();
const pointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  label: z.string().trim().min(2).max(180)
});
const bookingSchema = z.object({
  pickup: pointSchema,
  destination: pointSchema,
  vehicle: z.enum(["AUTO", "CAR", "BOLERO"]),
  idempotencyKey: z.string().uuid()
});

router.use(requireFirebaseUser);

router.post("/", async (req, res, next) => {
  try {
    const parsed = bookingSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "INVALID_BOOKING", details: parsed.error.flatten() });
    const { pickup, destination, vehicle, idempotencyKey } = parsed.data;
    if (!validPoint(pickup) || !validPoint(destination)) return res.status(400).json({ error: "INVALID_COORDINATES" });
    if (pickup.lat === destination.lat && pickup.lng === destination.lng) {
      return res.status(400).json({ error: "PICKUP_AND_DESTINATION_MUST_DIFFER" });
    }

    const estimate = calculateEstimate({ vehicle, pickup, destination });
    const client = await req.app.locals.db.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query(
        "SELECT id, status, vehicle_type, pickup_label, destination_label, fare_estimate, currency, created_at FROM bookings WHERE customer_uid=$1 AND idempotency_key=$2",
        [req.user.uid, idempotencyKey]
      );
      if (existing.rowCount) {
        await client.query("COMMIT");
        return res.status(200).json({ booking: existing.rows[0], estimate, reused: true });
      }
      const inserted = await client.query(
        `INSERT INTO bookings
         (customer_uid, idempotency_key, vehicle_type, pickup_label, pickup_lat, pickup_lng,
          destination_label, destination_lat, destination_lng, fare_estimate, currency, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'requested')
         RETURNING id, status, vehicle_type, pickup_label, destination_label, fare_estimate, currency, created_at`,
        [req.user.uid, idempotencyKey, vehicle, pickup.label, pickup.lat, pickup.lng,
         destination.label, destination.lat, destination.lng, estimate.amount, estimate.currency]
      );
      await client.query(
        "INSERT INTO booking_events (booking_id, actor_uid, event_type, metadata) VALUES ($1,$2,'booking_requested',$3::jsonb)",
        [inserted.rows[0].id, req.user.uid, JSON.stringify({ source: "customer_app" })]
      );
      await client.query("COMMIT");
      return res.status(201).json({ booking: inserted.rows[0], estimate, message: "Ride request saved. A driver is not assigned yet." });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) { next(error); }
});

router.get("/mine", async (req, res, next) => {
  try {
    const result = await req.app.locals.db.query(
      `SELECT id, status, vehicle_type, pickup_label, destination_label,
              fare_estimate, currency, created_at, updated_at
       FROM bookings WHERE customer_uid=$1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.uid]
    );
    res.json({ bookings: result.rows });
  } catch (error) { next(error); }
});

router.get("/:id", async (req, res, next) => {
  try {
    const result = await req.app.locals.db.query(
      `SELECT id, status, vehicle_type, pickup_label, destination_label,
              fare_estimate, currency, created_at, updated_at
       FROM bookings WHERE id=$1 AND customer_uid=$2`,
      [req.params.id, req.user.uid]
    );
    if (!result.rowCount) return res.status(404).json({ error: "BOOKING_NOT_FOUND" });
    res.json({ booking: result.rows[0] });
  } catch (error) { next(error); }
});

export default router;
