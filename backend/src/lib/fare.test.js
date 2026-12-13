import test from "node:test";
import assert from "node:assert/strict";
import { calculateEstimate, validPoint } from "./fare.js";

test("calculates an indicative fare for an allowed vehicle", () => {
  const result = calculateEstimate({
    vehicle: "AUTO",
    pickup: { lat: 20.2961, lng: 85.8245 },
    destination: { lat: 20.355, lng: 85.819 },
    env: { FARE_AUTO_BASE: "30", FARE_AUTO_PER_KM: "12", FARE_MINIMUM: "50", FARE_ROUTE_MULTIPLIER: "1.3" }
  });
  assert.equal(result.currency, "INR");
  assert.equal(result.estimateOnly, true);
  assert.ok(result.amount >= 50);
  assert.ok(result.estimatedDistanceKm > 0);
});

test("rejects unsupported vehicle categories", () => {
  assert.throws(() => calculateEstimate({
    vehicle: "BIKE",
    pickup: { lat: 20, lng: 85 },
    destination: { lat: 21, lng: 86 }
  }), /UNSUPPORTED_VEHICLE/);
});

test("validates coordinate boundaries", () => {
  assert.equal(validPoint({ lat: 90, lng: 180 }), true);
  assert.equal(validPoint({ lat: 91, lng: 0 }), false);
});
