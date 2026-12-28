import { SignJWT, jwtVerify } from "jose";
import type { NextResponse } from "next/server";
import type { Role } from "./constants";

const secretKey = () =>
  new TextEncoder().encode(process.env.JWT_SECRET || "dev-only-insecure-secret");

export const ACCESS_COOKIE = "insent_at";
export const REFRESH_COOKIE = "insent_rt";
export const OWNER_COOKIE = "insent_owner";
export const LANG_COOKIE = "insent_lang";

export const ACCESS_TTL_SECONDS = 15 * 60; // 15 دقيقة
export const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 أيام
export const OWNER_TTL_SECONDS = 12 * 60 * 60; // 12 ساعة

export interface AccessPayload {
  sub: string; // userId
  tid: string; // tenantId
  role: Role;
  name: string;
  email: string;
  typ: "access";
}

export async function signAccessToken(p: Omit<AccessPayload, "typ">): Promise<string> {
  return new SignJWT({ ...p, typ: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(p.sub)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function signRefreshToken(p: {
  sub: string;
  tid: string;
  jti: string;
}): Promise<string> {
  return new SignJWT({ tid: p.tid, typ: "refresh" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(p.sub)
    .setJti(p.jti)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function signOwnerToken(name: string): Promise<string> {
  return new SignJWT({ role: "OWNER", typ: "owner", name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject("owner")
    .setIssuedAt()
    .setExpirationTime(`${OWNER_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function verifyJwt(token: string): Promise<Record<string, unknown> | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    return payload as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function setAuthCookies(
  res: NextResponse,
  tokens: { access: string; refresh: string }
) {
  const base = { httpOnly: true, sameSite: "lax" as const, path: "/" };
  res.cookies.set(ACCESS_COOKIE, tokens.access, { ...base, maxAge: ACCESS_TTL_SECONDS });
  res.cookies.set(REFRESH_COOKIE, tokens.refresh, { ...base, maxAge: REFRESH_TTL_SECONDS });
}

export function clearAuthCookies(res: NextResponse) {
  const base = { httpOnly: true, sameSite: "lax" as const, path: "/" };
  res.cookies.set(ACCESS_COOKIE, "", { ...base, maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...base, maxAge: 0 });
}

export function setOwnerCookie(res: NextResponse, token: string) {
  res.cookies.set(OWNER_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: OWNER_TTL_SECONDS,
  });
}

export function clearOwnerCookie(res: NextResponse) {
  res.cookies.set(OWNER_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}
