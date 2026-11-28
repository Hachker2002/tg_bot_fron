import { apiRequest } from "./http";

export interface UserProfile {
    id?: string;
    _id?: string;
    name?: string;
    email: string;
    role: "user" | "admin";
    plan: string;
    planExpiresAt?: string | null;
}

export interface AuthResponse {
    token: string;
    user: UserProfile;
}

export function loginApi(email: string, password: string) {
    return apiRequest<AuthResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
    });
}

export function registerApi(name: string, email: string, password: string) {
    return apiRequest<AuthResponse>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
    });
}

export function getMeApi() {
    return apiRequest<{ user?: UserProfile } & UserProfile>("/api/auth/me");
}