-- Jobs Near Me: store geocoded coordinates on each job row.
-- Populated asynchronously at post-time via Nominatim geocoding in the API.

ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

-- Partial index: only index rows that have been geocoded (keeps index small)
CREATE INDEX IF NOT EXISTS idx_jobs_latlng
  ON public.jobs(lat, lng)
  WHERE lat IS NOT NULL AND lng IS NOT NULL;
