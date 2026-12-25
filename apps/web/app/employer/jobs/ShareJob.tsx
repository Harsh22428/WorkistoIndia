"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { downloadJobPoster } from "./jobPoster";

export function ShareJob({ id, title }: { id: number; title: string }) {
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("");
  const [status, setStatus] = useState("");
  async function poster() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setStatus("");
    try {
      const { job } = await api(`/api/jobs/${id}`);
      await downloadJobPoster(job);
      setStatus("Job poster downloaded.");
    } catch {
      setStatus("Could not download the poster. Check the job is live and try again.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function share() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setStatus("");
    const url = new URL(`/jobs/${id}`, window.location.origin).href;
    const download = process.env.NEXT_PUBLIC_CANDIDATE_DOWNLOAD_URL;
    const text = [`Apply for ${title} on Jobodaya. No registration fees.`, download && `Get the candidate app: ${download}`].filter(Boolean).join("\n");
    const message = `${text}\n${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
      } else {
        await navigator.clipboard.writeText(message);
        setStatus("Job details and link copied.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setManual(message);
        setStatus("Select and copy the message to share this job.");
      }
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <div>
      <Button size="sm" variant="outline" loading={busy} onClick={share} aria-label={`Share ${title}`}>Share job</Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={poster} aria-label={`Download poster for ${title}`}>Download poster</Button>
      <p role="status" className="text-xs text-ink-600">{status}</p>
      {manual && <textarea aria-label="Job sharing message" readOnly value={manual} onFocus={event => event.currentTarget.select()} />}
    </div>
  );
}
