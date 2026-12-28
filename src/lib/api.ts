import { NextResponse } from "next/server";
import { ZodError, type ZodSchema } from "zod";

/** مغلف الأخطاء العربي {error} */
export function fail(status: number, message: string): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function ok<T>(data: T, status = 200): NextResponse {
  return NextResponse.json(data as object, { status });
}

export function ipFrom(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

/** التحقق بـ zod مع رسائل عربية */
export function parseBody<T>(schema: ZodSchema<T>, body: unknown):
  { ok: true; data: T } | { ok: false; res: NextResponse } {
  const result = schema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const field = first?.path?.join(".") ?? "";
    const msg = first?.message ?? "قيمة غير صالحة";
    return {
      ok: false,
      res: fail(400, `بيانات غير صالحة${field ? ` (${field})` : ""}: ${msg}`),
    };
  }
  return { ok: true, data: result.data };
}
