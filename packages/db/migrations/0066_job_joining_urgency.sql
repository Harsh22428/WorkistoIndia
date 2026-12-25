ALTER TABLE public.jobs ADD COLUMN joining_urgency text CHECK
  (joining_urgency IN ('immediate', 'within_week', 'within_month', 'flexible'));

-- Keep the earlier RPC signature for previously deployed clients.
CREATE OR REPLACE FUNCTION public.published_nearby_job_page(
  p_lat double precision, p_lng double precision, p_radius double precision, p_search text, p_location text,
  p_salary_min numeric, p_salary_max numeric, p_experience numeric, p_job_type text, p_sector text, p_category text,
  p_page integer, p_limit integer, p_joining_urgency text
) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  WITH nearby AS MATERIALIZED (
    SELECT j.id, 12742 * asin(sqrt(least(1, power(sin(radians(j.lat - p_lat) / 2), 2) +
          cos(radians(p_lat)) * cos(radians(j.lat)) * power(sin(radians(j.lng - p_lng) / 2), 2)))) AS distance_km
      FROM public.jobs j
      WHERE j.status = 'active' AND NOT j.hidden_by_plan AND j.lng IS NOT NULL
        AND j.lat BETWEEN p_lat - p_radius / 110 AND p_lat + p_radius / 110
        AND (j.job_type <> 'walk_in' OR j.walkin_end_date IS NULL OR j.walkin_end_date >= (now() AT TIME ZONE 'Asia/Kolkata')::date)
        AND (p_search IS NULL OR j.job_title ILIKE '%' || p_search || '%')
        AND (p_location IS NULL OR j.location ILIKE '%' || p_location || '%')
        AND (p_salary_min IS NULL OR j.salary_max >= p_salary_min)
        AND (p_salary_max IS NULL OR j.salary_min <= p_salary_max)
        AND (p_experience IS NULL OR j.experience_required <= p_experience)
        AND (p_joining_urgency IS NULL OR j.joining_urgency = p_joining_urgency)
        AND (p_job_type IS NULL OR j.job_type::text = p_job_type)
        AND (p_sector IS NULL OR j.sector_id = (SELECT s.id FROM public.job_sectors s WHERE s.slug = p_sector))
        AND (p_category IS NULL OR j.category_id = (SELECT c.id FROM public.job_categories c WHERE c.slug = p_category))
  ), within_radius AS MATERIALIZED (
    SELECT id, distance_km FROM nearby WHERE distance_km <= p_radius
  ), page AS (
    SELECT id, distance_km FROM within_radius ORDER BY distance_km, id DESC
      OFFSET (p_page::bigint - 1) * p_limit LIMIT p_limit
  )
  SELECT jsonb_build_object('total', (SELECT count(*) FROM within_radius), 'jobs',
    COALESCE((SELECT jsonb_agg(to_jsonb(page) ORDER BY distance_km, id DESC) FROM page), '[]'::jsonb));
$$;
REVOKE EXECUTE ON FUNCTION public.published_nearby_job_page(double precision, double precision, double precision, text, text, numeric, numeric, numeric, text, text, text, integer, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.published_nearby_job_page(double precision, double precision, double precision, text, text, numeric, numeric, numeric, text, text, text, integer, integer, text) TO service_role;
