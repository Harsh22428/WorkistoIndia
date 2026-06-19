import { Router } from "express";
import { authJwt } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import { HttpError } from "../middleware/error";
import { recommendedJobsForCandidate, recommendedCandidatesForJob } from "../services/matching";

const r = Router();

r.get("/recommended-jobs/:candidate_id", authJwt, async (req, res, next) => {
  try {
    const id = Number(req.params.candidate_id);
    if (!Number.isInteger(id)) throw new HttpError(400, "invalid_id");
    // A candidate can only see their OWN recommendations (admins can see any).
    if (id !== req.user!.id && req.user!.role !== "admin") throw new HttpError(403, "forbidden");
    const results = await recommendedJobsForCandidate(id);
    res.json({ results });
  } catch (e) { next(e); }
});

r.get("/recommended-candidates/:job_id", authJwt, async (req, res, next) => {
  try {
    const id = Number(req.params.job_id);
    if (!Number.isInteger(id)) throw new HttpError(400, "invalid_id");
    // Only the employer who owns the job (or an admin) may see its candidate
    // ranking — otherwise any logged-in user could mine recommendations.
    if (req.user!.role !== "admin") {
      const admin = supabaseAdmin();
      const { data: emp } = await admin.from("employers").select("id").eq("user_id", req.user!.id).maybeSingle();
      const { data: job } = await admin.from("jobs").select("employer_id").eq("id", id).maybeSingle();
      if (!emp || !job || job.employer_id !== emp.id) throw new HttpError(403, "forbidden");
    }
    const results = await recommendedCandidatesForJob(id);
    res.json({ results });
  } catch (e) { next(e); }
});

export default r;
