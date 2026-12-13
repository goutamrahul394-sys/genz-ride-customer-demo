import { Router } from "express";
import { z } from "zod";
import { calculateEstimate } from "../lib/fare.js";

const router = Router();
const schema = z.object({
  vehicle: z.enum(["AUTO", "CAR", "BOLERO"]),
  pickup: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  destination: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
});

router.post("/estimate", (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "INVALID_ESTIMATE_REQUEST" });
  if (parsed.data.pickup.lat === parsed.data.destination.lat &&
      parsed.data.pickup.lng === parsed.data.destination.lng) {
    return res.status(400).json({ error: "PICKUP_AND_DESTINATION_MUST_DIFFER" });
  }
  try {
    return res.json({ estimate: calculateEstimate(parsed.data) });
  } catch {
    return res.status(400).json({ error: "FARE_ESTIMATE_UNAVAILABLE" });
  }
});

export default router;
