import { createClient, type Session, type User } from "@supabase/supabase-js";
import { cookies } from "next/headers";

const COOKIE_TTL = 60 * 60 * 24 * 30;
const secureCookies = process.env.NODE_ENV === "production";
const cookiePrefix = secureCookies ? "__Host-" : "";
const ACCESS_COOKIE = `${cookiePrefix}ainslup-access`;
const REFRESH_COOKIE = `${cookiePrefix}ainslup-refresh`;

type CookieStore = Awaited<ReturnType<typeof cookies>>;

export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase server configuration is missing.");
  return { url, key };
}

export function createAuthClient() {
  const { url, key } = supabaseConfig();
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

const cookieOptions = {
  httpOnly: true,
  secure: secureCookies,
  sameSite: "lax" as const,
  path: "/",
  priority: "high" as const,
};

export function setAuthCookies(store: CookieStore, session: Session) {
  const accessTtl = Math.max(60, Number(session.expires_in) || 3600);
  store.set(ACCESS_COOKIE, session.access_token, { ...cookieOptions, maxAge: accessTtl });
  store.set(REFRESH_COOKIE, session.refresh_token, { ...cookieOptions, maxAge: COOKIE_TTL });
}

export function clearAuthCookies(store: CookieStore) {
  store.set(ACCESS_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  store.set(REFRESH_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}

function tokenExpiresSoon(token: string) {
  try {
    const payload = token.split(".")[1];
    if (!payload) return true;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(normalized)) as { exp?: number };
    return !Number.isFinite(claims.exp) || Number(claims.exp) * 1000 <= Date.now() + 60_000;
  } catch {
    return true;
  }
}

export async function refreshAuthCookies(store: CookieStore): Promise<string | null> {
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;
  const { data, error } = await createAuthClient().auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session) return null;
  setAuthCookies(store, data.session);
  return data.session.access_token;
}

export async function getAccessToken(store: CookieStore): Promise<string | null> {
  const accessToken = store.get(ACCESS_COOKIE)?.value;
  if (accessToken && !tokenExpiresSoon(accessToken)) return accessToken;
  return refreshAuthCookies(store);
}

export async function getAuthenticatedUser(
  store: CookieStore,
): Promise<{ accessToken: string; user: User } | null> {
  let accessToken = await getAccessToken(store);
  if (!accessToken) return null;

  let { data, error } = await createAuthClient().auth.getUser(accessToken);
  if ((error || !data.user) && store.get(REFRESH_COOKIE)?.value) {
    const refreshedToken = await refreshAuthCookies(store);
    if (refreshedToken) {
      accessToken = refreshedToken;
      ({ data, error } = await createAuthClient().auth.getUser(accessToken));
    }
  }
  if (error || !data.user) return null;
  return { accessToken, user: data.user };
}

export function sameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0].trim();
    const host = forwardedHost || request.headers.get("host");
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0].trim();
    const protocol = forwardedProto || new URL(request.url).protocol.slice(0, -1);
    const expectedOrigin = host ? new URL(`${protocol}://${host}`).origin : new URL(request.url).origin;
    return new URL(origin).origin === expectedOrigin;
  } catch {
    return false;
  }
}

export function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store, private" },
  });
}
