CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_uid TEXT NOT NULL,
  idempotency_key UUID NOT NULL,
  vehicle_type TEXT NOT NULL CHECK (vehicle_type IN ('AUTO','CAR','BOLERO')),
  pickup_label TEXT NOT NULL,
  pickup_lat DOUBLE PRECISION NOT NULL CHECK (pickup_lat BETWEEN -90 AND 90),
  pickup_lng DOUBLE PRECISION NOT NULL CHECK (pickup_lng BETWEEN -180 AND 180),
  destination_label TEXT NOT NULL,
  destination_lat DOUBLE PRECISION NOT NULL CHECK (destination_lat BETWEEN -90 AND 90),
  destination_lng DOUBLE PRECISION NOT NULL CHECK (destination_lng BETWEEN -180 AND 180),
  fare_estimate INTEGER NOT NULL CHECK (fare_estimate >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested','searching','driver_assigned','driver_arriving','in_progress','completed','cancelled','no_driver')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_uid, idempotency_key)
);

CREATE INDEX IF NOT EXISTS bookings_customer_created_idx
  ON bookings (customer_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS bookings_status_created_idx
  ON bookings (status, created_at DESC);

CREATE TABLE IF NOT EXISTS booking_events (
  id BIGSERIAL PRIMARY KEY,
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  actor_uid TEXT,
  event_type TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS booking_events_booking_created_idx
  ON booking_events (booking_id, created_at);
