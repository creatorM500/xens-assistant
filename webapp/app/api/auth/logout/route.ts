import { cookies } from "next/headers";
import { clearAuthCookies, getAccessToken, jsonResponse, sameOriginRequest, supabaseConfig } from "../../../../lib/auth-server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOriginRequest(request)) return jsonResponse({ error: "Solicitud no permitida." }, 403);
  const store = await cookies();
  const accessToken = await getAccessToken(store);
  if (accessToken) {
    const { url, key } = supabaseConfig();
    await fetch(`${url}/auth/v1/logout`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    }).catch(() => undefined);
  }
  clearAuthCookies(store);
  return jsonResponse({ ok: true });
}
