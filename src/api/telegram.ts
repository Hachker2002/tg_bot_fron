import { apiRequest } from "./http";

export interface TelegramDialog {
    id: string;
    title: string;
    username?: string | null;
    type: "group" | "supergroup" | "channel" | "user";
    participantsCount?: number;
}

export interface TelegramStatusResponse {
    connected: boolean;
    phone?: string;
    user?: {
        id?: string;
        firstName?: string;
        username?: string;
    };
}

export interface TelegramDialogsPayload {
    apiId?: number;
    apiHash?: string;
    sessionString?: string;
}

export function getTelegramStatusApi() {
    return apiRequest<TelegramStatusResponse>("/api/telegram/status");
}

export function sendTelegramCodeApi(payload: {
    apiId: number;
    apiHash: string;
    phone: string;
}) {
    return apiRequest<{
        loginKey?: string;
        phoneCodeHash?: string;
        message?: string;
    }>("/api/telegram/send-code", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export function verifyTelegramCodeApi(payload: {
    loginKey?: string;
    apiId: number;
    apiHash: string;
    phone: string;
    code: string;
    phoneCodeHash?: string;
    password?: string;
}) {
    return apiRequest<{
        ok?: boolean;
        connected?: boolean;
        message?: string;
        needPassword?: boolean;
    }>("/api/telegram/verify-code", {
        method: "POST",
        body: JSON.stringify(payload),
    });
}

export function getTelegramDialogsApi(payload?: TelegramDialogsPayload) {
    const hasPayload = Boolean(
        payload && (payload.apiId || payload.apiHash || payload.sessionString)
    );

    if (hasPayload) {
        return apiRequest<{ dialogs?: TelegramDialog[] } | TelegramDialog[]>(
            "/api/telegram/dialogs",
            {
                method: "POST",
                body: JSON.stringify(payload),
            }
        );
    }

    return apiRequest<{ dialogs?: TelegramDialog[] } | TelegramDialog[]>(
        "/api/telegram/dialogs"
    );
}

export function disconnectTelegramApi() {
    return apiRequest<{ message?: string }>("/api/telegram/disconnect", {
        method: "POST",
    });
}