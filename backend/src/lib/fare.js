const VEHICLES = Object.freeze({
  AUTO: { base: "FARE_AUTO_BASE", perKm: "FARE_AUTO_PER_KM" },
  CAR: { base: "FARE_CAR_BASE", perKm: "FARE_CAR_PER_KM" },
  BOLERO: { base: "FARE_BOLERO_BASE", perKm: "FARE_BOLERO_PER_KM" }
});

export function calculateEstimate({ vehicle, pickup, destination, env = process.env }) {
  const config = VEHICLES[String(vehicle || "").toUpperCase()];
  if (!config) throw new Error("UNSUPPORTED_VEHICLE");

  const number = (key, fallback) => {
    const parsed = Number(env[key] ?? fallback);
    if (!Number.isFinite(parsed) || parsed < 0) throw new Error("INVALID_FARE_CONFIG");
    return parsed;
  };
  const toRadians = value => value * Math.PI / 180;
  const lat1 = toRadians(pickup.lat);
  const lat2 = toRadians(destination.lat);
  const dLat = lat2 - lat1;
  const dLon = toRadians(destination.lng - pickup.lng);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  const straightLineKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const multiplier = number("FARE_ROUTE_MULTIPLIER", 1.3);
  const estimatedKm = Math.max(0.1, straightLineKm * multiplier);
  const base = number(config.base, 30);
  const perKm = number(config.perKm, 12);
  const minimum = number("FARE_MINIMUM", 50);
  const amount = Math.max(minimum, Math.ceil(base + estimatedKm * perKm));
  return {
    currency: env.FARE_CURRENCY || "INR",
    amount,
    estimatedDistanceKm: Number(estimatedKm.toFixed(1)),
    estimateOnly: true,
    disclaimer: "Indicative estimate based on straight-line distance; final fare requires an approved route and fare policy."
  };
}

export function validPoint(point) {
  return point && Number.isFinite(point.lat) && Number.isFinite(point.lng) &&
    point.lat >= -90 && point.lat <= 90 && point.lng >= -180 && point.lng <= 180;
}
