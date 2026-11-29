import { apiRequest } from "./http";

export interface TelegramDialog {
    id: string;
    title: string;
    username?: string | null;
    type: "group" | "supergroup" | "channel" | "user";
    participantsCount?: number;
}

export interface TelegramStatusResponse {
    ok?: boolean;
    connected: boolean;
    phone?: string | null;
    apiId?: number | null;
    hasApiHash?: boolean;
}

export interface TelegramDialogsPayload {
    apiId?: number;
    apiHash?: string;
    sessionString?: string;
}

export type TelegramDialogsResponse =
    | { ok?: boolean; dialogs?: TelegramDialog[] }
    | TelegramDialog[];

export interface SendCodeResponse {
    ok?: boolean;
    loginKey?: string;
    phoneCodeHash?: string;
    message?: string;
}

export interface VerifyCodeResponse {
    ok?: boolean;
    connected?: boolean;
    message?: string;
    error?: string;
    needPassword?: boolean;
}

/** Ulangan akkaunt holati (haqiqat manbai: backend) */
export function getTelegramStatusApi() {
    return apiRequest<TelegramStatusResponse>("/api/telegram/status");
}

/** 1-qadam: Telegramga tasdiqlash kodini yuborish */
export function sendTelegramCodeApi(payload: {
    apiId: number;
    apiHash: string;
    phone: string;
}) {
    return apiRequest<SendCodeResponse>("/api/telegram/send-code", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

/** 2-qadam: kod va (kerak bo'lsa) 2FA parolni tasdiqlash */
export function verifyTelegramCodeApi(payload: {
    loginKey: string;
    apiId?: number;
    apiHash?: string;
    phone?: string;
    code: string;
    phoneCodeHash?: string;
    password?: string;
}) {
    return apiRequest<VerifyCodeResponse>("/api/telegram/verify-code", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

/**
 * Dialoglarni olish.
 * Odatda payload kerak emas: backend API ID, Hash va sessiyani bazadan oladi.
 */
export function getTelegramDialogsApi(payload?: TelegramDialogsPayload) {
    const hasPayload = Boolean(
        payload && (payload.apiId || payload.apiHash || payload.sessionString)
    );

    if (hasPayload) {
        return apiRequest<TelegramDialogsResponse>("/api/telegram/dialogs", {
            method: "POST",
            body: JSON.stringify(payload),
        });
    }

    return apiRequest<TelegramDialogsResponse>("/api/telegram/dialogs");
}

/** Javobdan dialoglar massivini xavfsiz ajratib olish */
export function extractDialogs(res: TelegramDialogsResponse): TelegramDialog[] {
    if (Array.isArray(res)) return res;
    return Array.isArray(res?.dialogs) ? res.dialogs : [];
}

export function disconnectTelegramApi() {
    return apiRequest<{ ok?: boolean; message?: string }>(
        "/api/telegram/disconnect",
        { method: "POST" }
    );
}