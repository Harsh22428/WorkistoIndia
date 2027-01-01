import { redirect } from "next/navigation";

export default function CandidateReferral({ searchParams }: { searchParams: { ref?: string | string[] } }) {
  const code = typeof searchParams.ref === "string" ? searchParams.ref.slice(0, 32) : "";
  redirect(code ? `/register?ref=${encodeURIComponent(code)}` : "/register");
}
