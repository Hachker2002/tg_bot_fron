import { reactive } from "vue";
import { getMeApi, loginApi, registerApi, type UserProfile } from "../api/auth";

interface AuthState {
    token: string | null;
    user: UserProfile | null;
    loading: boolean;
}

const state = reactive<AuthState>({
    token: localStorage.getItem("token"),
    user: null,
    loading: false,
});

export function useAuthStore() {
    function setToken(token: string | null) {
        state.token = token;
        if (token) {
            localStorage.setItem("token", token);
        } else {
            localStorage.removeItem("token");
            state.user = null;
        }
    }

    async function login(email: string, password: string) {
        state.loading = true;
        try {
            const res = await loginApi(email, password);
            setToken(res.token);
            state.user = res.user;
            return res.user;
        } finally {
            state.loading = false;
        }
    }

    async function register(name: string, email: string, password: string) {
        state.loading = true;
        try {
            const res = await registerApi(name, email, password);
            setToken(res.token);
            state.user = res.user;
            return res.user;
        } finally {
            state.loading = false;
        }
    }

    async function fetchMe() {
        if (!state.token) {
            state.user = null;
            return null;
        }
        state.loading = true;
        try {
            const res = await getMeApi();
            const profile = (res as { user?: UserProfile }).user ?? (res as UserProfile);
            state.user = profile;
            return profile;
        } catch {
            setToken(null);
            return null;
        } finally {
            state.loading = false;
        }
    }

    function logout() {
        setToken(null);
    }

    return {
        state,
        login,
        register,
        fetchMe,
        logout,
        setToken,
    };
}