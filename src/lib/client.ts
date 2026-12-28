"use client";

/** عميل الـ fetch للمتصفح — مسارات نسبية فقط + إعادة المحاولة بعد تجديد الجلسة */

let refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch("/api/auth/refresh", { method: "POST" })
      .then((r) => r.ok)
      .catch(() => false)
      .finally(() => {
        setTimeout(() => (refreshing = null), 100);
      });
  }
  return refreshing;
}

export async function api(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: { ...(init?.headers ?? {}), ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}) },
  });

  if (res.status === 401 && !path.includes("/api/auth/")) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return fetch(path, { credentials: "same-origin", ...init });
    }
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
  }
  return res;
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<{ data?: T; error?: string; res: Response }> {
  const res = await api(path, init);
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const err = (body as { error?: string } | null)?.error ?? `فشل الطلب (${res.status})`;
    return { error: err, res };
  }
  return { data: body as T, res };
}

export function jsonInit(method: string, payload: unknown): RequestInit {
  return { method, body: JSON.stringify(payload) };
}
