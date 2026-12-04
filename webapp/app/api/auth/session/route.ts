import { cookies } from "next/headers";
import { getAuthenticatedUser, jsonResponse } from "../../../../lib/auth-server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedUser(await cookies());
  return jsonResponse({
    user: session ? { id: session.user.id, email: session.user.email } : null,
  });
}
