const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:4000";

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

    const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers,
    });

    const data = await res.json().catch(() => ({} as Record<string, unknown>));

    if (!res.ok) {
        if (res.status === 401) {
            localStorage.removeItem("token");
        }
        const serverMsg =
            (typeof data?.message === "string" && data.message) ||
            (typeof data?.error === "string" && data.error) ||
            "";
        throw new Error(serverMsg || `So'rov xatosi (${res.status})`);
    }

    return data as T;
}