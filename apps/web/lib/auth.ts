import { supabase } from "./supabase";
import { api } from "./api";

type LoginResponse = {
  session: { access_token: string; refresh_token: string } | null;
  user: unknown;
};

// Password login by email OR mobile number. The server resolves a mobile to its
// email (candidates/employers/ARC all live in one users table), signs in, and
// returns a Supabase session which we persist client-side via setSession so the
// rest of the app (api() bearer token, /callback role routing) works unchanged.
export async function passwordLogin(identifier: string, password: string): Promise<void> {
  const { session } = await api<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ identifier: identifier.trim(), password }),
  });
  if (!session?.access_token || !session?.refresh_token) {
    throw new Error("invalid_credentials");
  }
  const { error } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (error) throw error;
}
