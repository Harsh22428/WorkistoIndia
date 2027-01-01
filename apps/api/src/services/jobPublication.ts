const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });

export function publishedWalkInFilter(now = new Date()) {
  return `job_type.neq.walk_in,walkin_end_date.gte.${indiaDate.format(now)},walkin_end_date.is.null`;
}
