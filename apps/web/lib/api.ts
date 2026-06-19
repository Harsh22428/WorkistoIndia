import { supabase } from "./supabase";

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  return data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {};
}

export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(await authHeaders()),
    ...(init.headers as Record<string, string> ?? {}),
  };
  const res = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const body: any = await res.json().catch(() => ({}));
    // Preserve the API's structured detail so callers can show which field
    // failed (Zod `issues`) instead of an opaque "validation_error".
    const e = new Error(body?.error ?? res.statusText);
    (e as any).issues = body?.issues;
    (e as any).status = res.status;
    throw e;
  }
  return res.json();
}

// Turn an error thrown by api() into a user-readable message. If the API
// returned Zod `issues`, name the first failing field instead of showing a
// generic "validation_error".
export function apiErrorMessage(e: any): string {
  if (Array.isArray(e?.issues) && e.issues.length) {
    const i = e.issues[0];
    const field = (i.path ?? []).join(".") || "Field";
    return `${field}: ${i.message}`;
  }
  return e?.message ?? "Something went wrong";
}

export async function apiForm<T = any>(path: string, form: FormData): Promise<T> {
  const headers = await authHeaders();
  const res = await fetch(`${BASE}${path}`, { method: "POST", headers, body: form });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
  return res.json();
}
