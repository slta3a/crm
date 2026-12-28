import { cookies, headers } from "next/headers";
import { verifyJwt } from "./auth";
import type { Role } from "./constants";

export interface Session {
  userId: string;
  tenantId: string;
  role: Role;
  name: string;
  email: string;
}

/** الجلسة تُشتق من الـ JWT في الكوكيز فقط — لا تُؤخذ من العميل أبداً. */
export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get("insent_at")?.value;
  if (!token) return null;
  const payload = await verifyJwt(token);
  if (!payload || payload.typ !== "access") return null;
  const role = payload.role as Role;
  if (!["SUPER_ADMIN", "MANAGER", "SALES"].includes(role)) return null;
  return {
    userId: String(payload.sub),
    tenantId: String(payload.tid),
    role,
    name: String(payload.name ?? ""),
    email: String(payload.email ?? ""),
  };
}

export async function getOwnerSession(): Promise<{ name: string } | null> {
  const jar = await cookies();
  const token = jar.get("insent_owner")?.value;
  if (!token) return null;
  const payload = await verifyJwt(token);
  if (!payload || payload.typ !== "owner") return null;
  return { name: String(payload.name ?? "مالك النظام") };
}

/** عنوان IP العميل من الترويسات (خلف البروكسي) */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip") || "127.0.0.1";
}
