import { Router } from "express";
import { authJwt } from "../middleware/auth";
import { recommendedJobsForCandidate, recommendedCandidatesForJob } from "../services/matching";

const r = Router();

r.get("/recommended-jobs/:candidate_id", authJwt, async (req, res, next) => {
  try {
    const id = Number(req.params.candidate_id);
    const results = await recommendedJobsForCandidate(id);
    res.json({ results });
  } catch (e) { next(e); }
});

r.get("/recommended-candidates/:job_id", authJwt, async (req, res, next) => {
  try {
    const id = Number(req.params.job_id);
    const results = await recommendedCandidatesForJob(id);
    res.json({ results });
  } catch (e) { next(e); }
});

export default r;
