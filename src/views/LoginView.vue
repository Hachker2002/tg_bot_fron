<template>
  <div class="auth-page">
    <div class="card">
      <template v-if="mode !== 'reset'">
        <div class="tabs">
          <button
              type="button"
              class="tab-btn"
              :class="{ active: mode === 'login' }"
              @click="switchMode('login')"
          >
            Kirish
          </button>
          <button
              type="button"
              class="tab-btn"
              :class="{ active: mode === 'register' }"
              @click="switchMode('register')"
          >
            Ro'yxatdan o'tish
          </button>
        </div>

        <form class="form" @submit.prevent="onSubmit">
          <template v-if="mode === 'register'">
            <label>Ism</label>
            <input
                v-model.trim="name"
                type="text"
                required
                placeholder="Ismingiz"
            />
          </template>

          <label>Email</label>
          <input
              v-model.trim="email"
              type="email"
              required
              placeholder="email@example.com"
          />

          <label>Parol</label>
          <div class="password-wrap">
            <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="6"
                placeholder="Kamida 6 ta belgi"
            />
            <button
                type="button"
                class="eye-btn"
                @click="showPassword = !showPassword"
                :aria-label="showPassword ? 'Parolni yashirish' : 'Parolni ko\'rsatish'"
            >
              <svg
                  v-if="!showPassword"
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
              >
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg
                  v-else
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
              >
                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                <line x1="2" x2="22" y1="2" y2="22" />
              </svg>
            </button>
          </div>

          <div v-if="mode === 'login'" class="forgot-row">
            <button type="button" class="link-btn" @click="openResetMode">
              Parolni unutdingizmi?
            </button>
          </div>

          <p v-if="infoMsg" class="success">{{ infoMsg }}</p>
          <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

          <button type="submit" class="submit-btn" :disabled="auth.state.loading">
            {{
              auth.state.loading
                  ? "Kutilmoqda..."
                  : mode === "login"
                      ? "Kirish"
                      : "Ro'yxatdan o'tish"
            }}
          </button>
        </form>
      </template>

      <template v-else>
        <div class="reset-header">
          <h3 class="reset-title">Parolni tiklash</h3>
          <button type="button" class="link-btn" @click="backToLogin">
            ← Kirishga qaytish
          </button>
        </div>

        <form
            v-if="resetStep === 'email'"
            class="form"
            @submit.prevent="onSendResetCode"
        >
          <label>Email</label>
          <input
              v-model.trim="resetEmail"
              type="email"
              required
              placeholder="email@example.com"
          />

          <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

          <button type="submit" class="submit-btn" :disabled="resetLoading">
            {{ resetLoading ? "Kod yuborilmoqda..." : "Tasdiqlash kodini yuborish" }}
          </button>
        </form>

        <form
            v-else
            class="form"
            @submit.prevent="onResetPassword"
        >
          <label>Email</label>
          <input
              v-model.trim="resetEmail"
              type="email"
              required
              placeholder="email@example.com"
          />

          <label>Tasdiqlash kodi (6 xonali)</label>
          <input
              v-model.trim="resetCode"
              type="text"
              required
              maxlength="6"
              placeholder="123456"
          />

          <label>Yangi parol</label>
          <div class="password-wrap">
            <input
                v-model="newPassword"
                :type="showPassword ? 'text' : 'password'"
                required
                minlength="6"
                placeholder="Kamida 6 ta belgi"
            />
            <button
                type="button"
                class="eye-btn"
                @click="showPassword = !showPassword"
                :aria-label="showPassword ? 'Parolni yashirish' : 'Parolni ko\'rsatish'"
            >
              <svg
                  v-if="!showPassword"
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
              >
                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg
                  v-else
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
              >
                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                <line x1="2" x2="22" y1="2" y2="22" />
              </svg>
            </button>
          </div>

          <p v-if="infoMsg" class="success">{{ infoMsg }}</p>
          <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

          <button type="submit" class="submit-btn" :disabled="resetLoading">
            {{ resetLoading ? "Saqlanmoqda..." : "Parolni almashtirish" }}
          </button>

          <button type="button" class="secondary-btn" :disabled="resetLoading" @click="onSendResetCode">
            Kodni qayta yuborish
          </button>
        </form>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const router = useRouter();

const mode = ref<"login" | "register" | "reset">("login");
const resetStep = ref<"email" | "code">("email");

const name = ref("");
const email = ref("");
const password = ref("");
const resetEmail = ref("");
const resetCode = ref("");
const newPassword = ref("");

const showPassword = ref(false);
const resetLoading = ref(false);
const errorMsg = ref("");
const infoMsg = ref("");

function getApiBase(): string {
  const raw =
      import.meta.env.VITE_API_URL ||
      import.meta.env.VITE_API_BASE_URL ||
      "";
  return String(raw).replace(/\/+$/, "");
}

function switchMode(newMode: "login" | "register") {
  mode.value = newMode;
  errorMsg.value = "";
  infoMsg.value = "";
}

function openResetMode() {
  mode.value = "reset";
  resetStep.value = "email";
  resetEmail.value = email.value.trim();
  resetCode.value = "";
  newPassword.value = "";
  errorMsg.value = "";
  infoMsg.value = "";
}

function backToLogin() {
  mode.value = "login";
  resetStep.value = "email";
  errorMsg.value = "";
}

async function onSubmit() {
  errorMsg.value = "";
  infoMsg.value = "";
  try {
    if (mode.value === "login") {
      await auth.login(email.value, password.value);
    } else {
      await auth.register(name.value, email.value, password.value);
    }
    router.push("/");
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : "Xatolik yuz berdi";
  }
}

async function onSendResetCode() {
  errorMsg.value = "";
  infoMsg.value = "";
  const targetEmail = resetEmail.value.trim().toLowerCase();
  if (!targetEmail) {
    errorMsg.value = "Emailni kiriting";
    return;
  }

  resetLoading.value = true;
  try {
    const base = getApiBase();
    const res = await fetch(`${base}/api/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: targetEmail }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "Kod yuborishda xatolik");
    }

    resetStep.value = "code";
    infoMsg.value = data?.message || "Tasdiqlash kodi emailingizga yuborildi";
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : "Kod yuborishda xatolik";
  } finally {
    resetLoading.value = false;
  }
}

async function onResetPassword() {
  errorMsg.value = "";
  infoMsg.value = "";

  const targetEmail = resetEmail.value.trim().toLowerCase();
  const code = resetCode.value.trim();
  const pass = newPassword.value;

  if (!targetEmail || !code || pass.length < 6) {
    errorMsg.value = "Email, 6 xonali kod va kamida 6 belgili yangi parolni kiriting";
    return;
  }

  resetLoading.value = true;
  try {
    const base = getApiBase();
    const res = await fetch(`${base}/api/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: targetEmail,
        code,
        newPassword: pass,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || "Parolni yangilashda xatolik");
    }

    email.value = targetEmail;
    password.value = "";
    mode.value = "login";
    resetStep.value = "email";
    infoMsg.value = data?.message || "Parol muvaffaqiyatli yangilandi. Endi kiring.";
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : "Parolni yangilashda xatolik";
  } finally {
    resetLoading.value = false;
  }
}
</script>

<style scoped>
.auth-page {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 16px;
  background: #f3f4f6;
}

.card {
  width: 100%;
  max-width: 390px;
  background: #fff;
  padding: 22px;
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  background: #f3f4f6;
  padding: 4px;
  border-radius: 10px;
  margin-bottom: 18px;
}

.tab-btn {
  border: none;
  background: transparent;
  padding: 8px 10px;
  border-radius: 8px;
  font-weight: 600;
  color: #4b5563;
  cursor: pointer;
}

.tab-btn.active {
  background: #fff;
  color: #111827;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

label {
  font-size: 14px;
  font-weight: 500;
  color: #374151;
}

input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  box-sizing: border-box;
}

.password-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.password-wrap input {
  padding-right: 44px;
}

.eye-btn {
  position: absolute;
  right: 4px;
  background: transparent;
  border: none;
  color: #6b7280;
  padding: 6px 10px;
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.eye-btn:hover {
  color: #111827;
}

.forgot-row {
  display: flex;
  justify-content: flex-end;
}

.link-btn {
  background: transparent;
  border: none;
  color: #2563eb;
  font-size: 13px;
  font-weight: 500;
  padding: 0;
  cursor: pointer;
}

.link-btn:hover {
  text-decoration: underline;
}

.reset-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.reset-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: #111827;
}

.submit-btn {
  margin-top: 6px;
  padding: 11px;
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}

.submit-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.secondary-btn {
  padding: 9px;
  background: #f3f4f6;
  color: #1f2937;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-weight: 500;
  cursor: pointer;
}

.error {
  color: #dc2626;
  font-size: 13px;
  margin: 0;
}

.success {
  color: #15803d;
  font-size: 13px;
  margin: 0;
}
</style>