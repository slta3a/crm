import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { REFRESH_COOKIE, clearAuthCookies } from "@/lib/auth";
import { sha256 } from "@/lib/hash";
import { getSession } from "@/lib/session";
import { logAudit } from "@/lib/audit";
import { ipFrom } from "@/lib/api";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getSession();
  const jar = await cookies();
  const refreshRaw = jar.get(REFRESH_COOKIE)?.value;
  if (refreshRaw) {
    await db.refreshToken.updateMany({
      where: { tokenHash: sha256(refreshRaw) },
      data: { revokedAt: new Date() },
    });
  }
  if (session) {
    await logAudit({
      tenantId: session.tenantId,
      actorId: session.userId,
      actorName: session.name,
      action: "تسجيل خروج",
      entity: "User",
      entityId: session.userId,
      ip: ipFrom(request),
    });
  }
  const res = NextResponse.json({ ok: true });
  clearAuthCookies(res);
  return res;
}
