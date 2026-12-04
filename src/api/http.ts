const FALLBACK_API_URL = "https://adjusted-outer-consciousness-voted.trycloudflare.com";

const rawApiUrl = String(import.meta.env.VITE_API_URL || "")
    .replace(/^VITE_API_URL=/i, "")
    .replace(/^\[+|\]+$/g, "")
    .trim()
    .replace(/\/+$/, "");

export const API_BASE = rawApiUrl || FALLBACK_API_URL;

export async function apiRequest<T>(
    path: string,
    options: RequestInit = {}
): Promise<T> {
    const token = localStorage.getItem("token");
    const headers = new Headers(options.headers || {});

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const res = await fetch(`${API_BASE}${normalizedPath}`, {
        ...options,
        headers,
    });

    const data = await res.json().catch(() => ({} as Record<string, unknown>));

    if (!res.ok) {
        if (res.status === 401 && !token) {
            localStorage.removeItem("token");
            throw new Error("Token topilmadi. Qaytadan tizimga kiring.");
        }

        const serverMsg =
            (typeof data?.message === "string" && data.message) ||
            (typeof data?.error === "string" && data.error) ||
            "";

        throw new Error(serverMsg || `So'rov xatosi (${res.status})`);
    }

    return data as T;
}