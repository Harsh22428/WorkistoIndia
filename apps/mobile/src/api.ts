import { ZodError, type ZodType } from "zod";

export class ApiError extends Error {
  constructor(
    readonly kind: "configuration" | "network" | "timeout" | "http" | "response",
    readonly status?: number,
    readonly retryAfterMs?: number,
    readonly code?: string,
  ) {
    super(kind);
  }
}

export function httpBase(value: string | undefined, allowHttp = false) {
  try {
    const configured = value?.trim() ?? "";
    if (!/^https?:\/\//i.test(configured) || configured.includes("\\")) throw new Error();
    const url = new URL(configured);
    const validProtocol = url.protocol === "https:" || (allowHttp && url.protocol === "http:");
    if (!validProtocol || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      throw new Error();
    }
    return url.origin;
  } catch {
    throw new ApiError("configuration");
  }
}

function retryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const time = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(time) ? Math.max(time, 0) : undefined;
}

type ApiOptions = { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; token?: string; body?: unknown; signal?: AbortSignal; timeoutMs?: number };

export async function requestApi<T>(path: `/api/${string}`, schema: ZodType<T>, options: ApiOptions = {}): Promise<T> {
  const url = `${httpBase(process.env.EXPO_PUBLIC_API_BASE_URL, __DEV__)}${path}`;
  const { method = "GET", body, token, signal } = options;
  const request = new AbortController();
  const abort = () => request.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) abort();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    abort();
  }, options.timeoutMs ?? 12_000);

  try {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined && !(body instanceof FormData)) headers["Content-Type"] = "application/json";
    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      signal: request.signal,
    });
    if (!response.ok) {
      const failure = await response.json().catch(() => null) as { error?: unknown } | null;
      if (timedOut) throw new ApiError("timeout");
      const code = typeof failure?.error === "string" && /^[a-z0-9_]{1,64}$/.test(failure.error) ? failure.error : undefined;
      throw new ApiError("http", response.status, retryAfter(response.headers.get("Retry-After")), code);
    }
    return schema.parse(await response.json());
  } catch (error) {
    if (signal?.aborted || error instanceof ApiError) throw error;
    if (timedOut) throw new ApiError("timeout");
    if (error instanceof ZodError || error instanceof SyntaxError) throw new ApiError("response");
    throw new ApiError("network");
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}

export function getApi<T>(path: `/api/${string}`, schema: ZodType<T>, signal?: AbortSignal): Promise<T> {
  return requestApi(path, schema, { signal });
}

export function retryRead(attempt: number, error: unknown) {
  if (attempt >= 1 || !(error instanceof ApiError)) return false;
  if ((error.retryAfterMs ?? 0) > 30_000) return false;
  return error.kind === "network" || error.kind === "timeout" || (error.status ?? 0) >= 500;
}
