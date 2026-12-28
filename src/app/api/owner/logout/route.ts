import { NextResponse } from "next/server";
import { clearOwnerCookie } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearOwnerCookie(res);
  return res;
}
