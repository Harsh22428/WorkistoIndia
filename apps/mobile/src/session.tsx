import "react-native-url-polyfill/auto";
import { createClient, isAuthRetryableFetchError, processLock, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import { z } from "zod";
import { ApiError, httpBase, requestApi } from "./api";
import { sessionStorage } from "./session-storage";
import { stopPush } from "./push";

const storageKey = "candidate-session-v1";
const user = z.object({ id: z.number().int().positive(), name: z.string().nullish(), email: z.string().nullish(), role: z.string() });
const passwordResponse = z.object({ session: z.object({ access_token: z.string().min(1), refresh_token: z.string().min(1) }) });
type Candidate = z.infer<typeof user> & { authId: string };
type Request = Parameters<typeof requestApi>[2];
type State = { status: "loading" | "guest" | "error"; error?: unknown } | { status: "candidate"; account: Candidate };

let client: SupabaseClient | undefined;
let authMutation: Promise<void> = Promise.resolve();

function serializeAuth<T>(action: () => Promise<T>): Promise<T> {
  const result = authMutation.then(action);
  authMutation = result.then(() => {}, () => {});
  return result;
}

function publicKey() {
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (key?.startsWith("sb_publishable_")) return key;
  try {
    if (key?.split(".").length === 3) {
      const payload = JSON.parse(atob(key.split(".")[1].replaceAll("-", "+").replaceAll("_", "/"))) as { role?: string };
      if (payload.role === "anon") return key;
    }
  } catch { /* Reject malformed and privileged keys below. */ }
  throw new ApiError("configuration");
}

function getClient() {
  if (!client) {
    const base = httpBase(process.env.EXPO_PUBLIC_SUPABASE_URL);
    client = createClient(base, publicKey(), {
      auth: { storage: sessionStorage, storageKey, lock: processLock, persistSession: true, detectSessionInUrl: false, autoRefreshToken: false, flowType: "pkce" },
      global: { fetch: authFetch },
    });
  }
  return client;
}

async function authFetch(input: RequestInfo | URL, options?: RequestInit) {
  const timer = new AbortController();
  const abort = () => timer.abort();
  options?.signal?.addEventListener("abort", abort, { once: true });
  if (options?.signal?.aborted) abort();
  const timeout = setTimeout(abort, 8_000);
  try {
    return await fetch(input, { ...options, signal: timer.signal });
  } finally {
    clearTimeout(timeout);
    options?.signal?.removeEventListener("abort", abort);
  }
}

async function identity(session: Pick<Session, "access_token">, signal?: AbortSignal) {
  const { user: account } = await requestApi("/api/auth/me", z.object({ user }), { token: session.access_token, signal });
  if (account.role !== "candidate") throw new ApiError("http", 403, undefined, "candidate_only");
  return account;
}

function clearSession(auth: SupabaseClient["auth"]) {
  return serializeAuth(async () => {
    await auth.stopAutoRefresh();
    try {
      const { error } = await auth.signOut({ scope: "local" });
      if (!error) return;
    } catch {
      // Secure storage is still cleared if the auth server is unreachable.
    }
    await sessionStorage.removeItem(storageKey);
  });
}

type SessionContextValue = {
  state: State;
  restore: () => Promise<void>;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  candidateRequest: <T>(accountId: number, path: `/api/${string}`, schema: z.ZodType<T>, options?: Omit<NonNullable<Request>, "token">) => Promise<T>;
};
const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const cache = useQueryClient();
  const [state, setState] = useState<State>({ status: "loading" });
  const current = useRef<Candidate | null>(null);
  const operation = useRef(0);

  const activate = useCallback((account: Candidate | null) => {
    if (current.current?.authId !== account?.authId) {
      cache.removeQueries({ queryKey: ["candidate"] });
      cache.getMutationCache().clear();
    }
    current.current = account;
    setState(account ? { status: "candidate", account } : { status: "guest" });
  }, [cache]);

  const restore = useCallback(async () => {
    const attempt = ++operation.current;
    setState({ status: "loading" });
    try {
      const { data, error } = await getClient().auth.getSession();
      if (error && isAuthRetryableFetchError(error)) throw new ApiError("network");
      if (!data.session) {
        if (attempt === operation.current) activate(null);
        return;
      }
      const account = await identity(data.session);
      if (attempt === operation.current) activate({ ...account, authId: data.session.user.id });
    } catch (error) {
      if (attempt !== operation.current) return;
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        await clearSession(getClient().auth).catch(() => undefined);
        if (attempt === operation.current) activate(null);
      } else {
        setState({ status: "error", error });
      }
    }
  }, [activate]);

  useEffect(() => { void restore(); }, [restore]);

  const authId = state.status === "candidate" ? state.account.authId : undefined;
  useEffect(() => {
    if (!authId) return;
    const auth = getClient().auth;
    function sync(status: typeof AppState.currentState) {
      if (status === "active") void auth.startAutoRefresh();
      else void auth.stopAutoRefresh();
    }
    sync(AppState.currentState);
    const appState = AppState.addEventListener("change", sync);
    const events = auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && current.current?.authId === authId) activate(null);
    });
    return () => {
      appState.remove();
      events.data.subscription.unsubscribe();
      void auth.stopAutoRefresh();
    };
  }, [activate, authId]);

  const signIn = useCallback(async (identifier: string, password: string) => {
    const auth = getClient().auth;
    const attempt = ++operation.current;
    const { session } = await requestApi("/api/auth/login", passwordResponse, { method: "POST", body: { identifier, password } });
    const account = await identity(session);
    if (attempt !== operation.current) return;
    const result = await serializeAuth(async () => attempt === operation.current ? auth.setSession(session) : null);
    if (!result) return;
    const { data, error } = result;
    if (error || !data.session) throw new ApiError(isAuthRetryableFetchError(error) ? "network" : "http", error?.status, undefined, "sign_in_failed");
    if (attempt === operation.current) activate({ ...account, authId: data.session.user.id });
  }, [activate]);

  const signOut = useCallback(async () => {
    const attempt = ++operation.current;
    const accountId = current.current?.id;
    activate(null);
    setState({ status: "loading" });
    void stopPush(accountId).catch(() => undefined);
    try {
      await clearSession(getClient().auth);
      if (attempt === operation.current) activate(null);
    } catch (error) {
      if (attempt === operation.current) setState({ status: "error", error });
    }
  }, [activate]);

  const candidateRequest: SessionContextValue["candidateRequest"] = useCallback(async (accountId, path, schema, options = {}) => {
    const account = current.current;
    const unavailable = new ApiError("http", 401, undefined, "session_required");
    if (!account || account.id !== accountId) throw unavailable;
    const requestOperation = operation.current;
    const sameAccount = () => current.current === account && operation.current === requestOperation;
    const auth = getClient().auth;
    const invalidateSession = async () => {
      if (!sameAccount()) return;
      const attempt = ++operation.current;
      activate(null);
      setState({ status: "loading" });
      void stopPush(account.id).catch(() => undefined);
      try {
        await clearSession(auth);
        if (attempt === operation.current) activate(null);
      } catch (error) {
        if (attempt === operation.current) setState({ status: "error", error });
      }
    };
    const send = async (session: Session | null) => {
      if (!session || session.user.id !== account.authId || !sameAccount()) throw unavailable;
      const result = await requestApi(path, schema, { ...options, token: session.access_token });
      if (!sameAccount()) throw unavailable;
      return result;
    };
    const { data, error } = await auth.getSession();
    if (error && isAuthRetryableFetchError(error)) throw new ApiError("network");
    if (!data.session && sameAccount()) activate(null);
    try {
      return await send(data.session);
    } catch (failure) {
      if (!(failure instanceof ApiError) || !sameAccount()) throw failure;
      if (failure.status === 403 && failure.code === "account_suspended") {
        await invalidateSession();
        throw failure;
      }
      if (failure.status !== 401) throw failure;
      if (options.method && options.method !== "GET") {
        await invalidateSession();
        throw failure;
      }
      // Reads may be refreshed once. Mutations are reconciled by their caller.
      const refreshed = await auth.refreshSession();
      if (isAuthRetryableFetchError(refreshed.error)) throw new ApiError("network");
      if (!refreshed.data.session) {
        await invalidateSession();
        throw unavailable;
      }
      try {
        return await send(refreshed.data.session);
      } catch (failure) {
        if (failure instanceof ApiError && (failure.status === 401 || failure.status === 403 && failure.code === "account_suspended")) await invalidateSession();
        throw failure;
      }
    }
  }, [activate]);

  const value = useMemo(() => ({ state, restore, signIn, signOut, candidateRequest }), [state, restore, signIn, signOut, candidateRequest]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("SessionProvider is required");
  return context;
}
