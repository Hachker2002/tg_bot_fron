<template>
  <div class="tg-page">
    <div class="header-row">
      <h2>Telegram ulash va dialoglar</h2>
      <span class="status-pill" :class="{ online: connected }">
        {{ connected ? "Ulangan" : "Ulanmagan" }}
      </span>
    </div>

    <!-- 1. API ID, API HASH VA TELEFON ORQALI KIRISH -->
    <div v-if="!connected" class="card">
      <div class="helper-box">
        <strong>API ID va API Hash qayerdan olinadi?</strong>
        <p>
          1. <a href="https://my.telegram.org" target="_blank" rel="noopener">my.telegram.org</a> saytiga telefon raqamingiz bilan kiring.<br />
          2. <b>API development tools</b> bo‘limidan <code>App api_id</code> va <code>App api_hash</code> ni olib pastga kiriting.
        </p>
      </div>

      <form v-if="step === 'form'" class="form" autocomplete="off" @submit.prevent="onSendCode">
        <div class="grid-2">
          <div>
            <label>API ID</label>
            <input
                v-model.number="apiId"
                type="number"
                autocomplete="off"
                required
                placeholder="Masalan: 37592618"
            />
          </div>
          <div>
            <label>API Hash</label>
            <input
                v-model.trim="apiHash"
                type="text"
                autocomplete="off"
                required
                placeholder="32 belgili api_hash"
            />
          </div>
        </div>

        <div>
          <label>Telefon raqam</label>
          <input
              v-model.trim="phone"
              type="tel"
              autocomplete="off"
              required
              placeholder="+998901234567"
          />
        </div>

        <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

        <div class="btn-row">
          <button type="submit" class="primary-btn" :disabled="loading || disconnecting">
            {{ loading ? "Kod yuborilmoqda..." : "Kod yuborish" }}
          </button>
        </div>
      </form>

      <!-- 2. KOD VA 2FA PAROLNI TASDIQLASH -->
      <form v-else class="form" autocomplete="off" @submit.prevent="onVerifyCode">
        <p class="sub-text">
          <b>{{ phone }}</b> raqamiga yuborilgan tasdiqlash kodini kiriting.
        </p>

        <div>
          <label>Telegram kodi</label>
          <input
              v-model.trim="code"
              type="text"
              autocomplete="off"
              required
              placeholder="Masalan: 12345"
          />
        </div>

        <div v-if="needPassword">
          <label>2FA parol (Cloud Password)</label>
          <input
              v-model="password"
              type="password"
              autocomplete="off"
              required
              placeholder="Ikki bosqichli parol"
          />
        </div>

        <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

        <div class="btn-row">
          <button type="submit" class="primary-btn" :disabled="loading || disconnecting">
            {{ loading ? "Tasdiqlanmoqda..." : "Tasdiqlash va ulash" }}
          </button>
          <button
              type="button"
              class="secondary-btn"
              :disabled="loading || disconnecting"
              @click="resetAuthStep"
          >
            Orqaga
          </button>
        </div>
      </form>
    </div>

    <!-- 3. ULANGANDAN KEYIN: GURUHLAR, KANALLAR VA ODAMLAR RO'YXATI -->
    <div v-else class="dialogs-section">
      <div class="card toolbar-card">
        <div class="toolbar-top">
          <div>
            <strong>Akkaunt ulangan</strong>
            <p class="sub-text" v-if="connectedPhone">Raqam: {{ connectedPhone }}</p>
            <p class="sub-text" v-else-if="apiId">API ID: {{ apiId }}</p>
          </div>
          <div class="btn-row">
            <button
                type="button"
                class="primary-btn"
                :disabled="loadingDialogs || disconnecting"
                @click="loadDialogs"
            >
              {{ loadingDialogs ? "Tortilmoqda..." : "Ro‘yxatni yangilash" }}
            </button>
            <button
                type="button"
                class="danger-btn"
                :disabled="loadingDialogs || disconnecting"
                @click="onDisconnectTelegram"
            >
              {{ disconnecting ? "Chiqilmoqda..." : "Chiqish" }}
            </button>
          </div>
        </div>

        <div class="filters">
          <input
              v-model.trim="searchQuery"
              type="search"
              placeholder="Nomi yoki ID bo‘yicha qidirish..."
          />

          <div class="filter-tabs">
            <button
                v-for="tab in filterTabs"
                :key="tab.value"
                type="button"
                class="chip"
                :class="{ active: activeFilter === tab.value }"
                @click="activeFilter = tab.value"
            >
              {{ tab.label }} ({{ countByType(tab.value) }})
            </button>
          </div>
        </div>
      </div>

      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

      <div v-if="loadingDialogs" class="empty-box">
        Guruhlar, kanallar va odamlar yuklanmoqda...
      </div>

      <div v-else-if="filteredDialogs.length === 0" class="empty-box">
        Hech narsa topilmadi.
      </div>

      <div v-else class="dialog-grid">
        <div v-for="item in filteredDialogs" :key="item.id" class="dialog-card">
          <div class="dialog-head">
            <span class="type-badge" :class="item.type">
              {{ formatType(item.type) }}
            </span>
          </div>

          <div class="dialog-title">{{ item.title || "Nomsiz" }}</div>

          <div class="dialog-meta">
            <span>ID: <code>{{ item.id }}</code></span>
            <span v-if="item.username">@{{ item.username }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  disconnectTelegramApi,
  getTelegramDialogsApi,
  getTelegramStatusApi,
  sendTelegramCodeApi,
  verifyTelegramCodeApi,
  type TelegramDialog,
} from "../api/telegram";

const connected = ref(false);
const connectedPhone = ref("");

const step = ref<"form" | "code">("form");
const apiId = ref<number | null>(null);
const apiHash = ref("");
const phone = ref("");
const code = ref("");
const password = ref("");
const needPassword = ref(false);
const loginKey = ref("");
const phoneCodeHash = ref("");

const loading = ref(false);
const loadingDialogs = ref(false);
const disconnecting = ref(false);
const errorMsg = ref("");

const dialogs = ref<TelegramDialog[]>([]);
const searchQuery = ref("");
const activeFilter = ref<"all" | "group" | "channel" | "user">("all");

const filterTabs: { label: string; value: "all" | "group" | "channel" | "user" }[] = [
  { label: "Barchasi", value: "all" },
  { label: "Guruhlar", value: "group" },
  { label: "Kanallar", value: "channel" },
  { label: "Odamlar", value: "user" },
];

function normalizeType(type: TelegramDialog["type"]) {
  if (type === "supergroup") return "group";
  return type;
}

function formatType(type: TelegramDialog["type"]) {
  const t = normalizeType(type);
  if (t === "group") return "Guruh";
  if (t === "channel") return "Kanal";
  return "Odam";
}

function countByType(filter: "all" | "group" | "channel" | "user") {
  if (filter === "all") return dialogs.value.length;
  return dialogs.value.filter((d) => normalizeType(d.type) === filter).length;
}

const filteredDialogs = computed(() => {
  return dialogs.value.filter((d) => {
    const matchType =
        activeFilter.value === "all" || normalizeType(d.type) === activeFilter.value;
    const q = searchQuery.value.toLowerCase();
    const matchQuery =
        !q ||
        (d.title || "").toLowerCase().includes(q) ||
        String(d.id).includes(q) ||
        (d.username || "").toLowerCase().includes(q);
    return matchType && matchQuery;
  });
});

function resetAuthStep() {
  step.value = "form";
  code.value = "";
  password.value = "";
  needPassword.value = false;
  loginKey.value = "";
  phoneCodeHash.value = "";
  errorMsg.value = "";
}

function resetAllTelegramState() {
  connected.value = false;
  connectedPhone.value = "";
  step.value = "form";
  apiId.value = null;
  apiHash.value = "";
  phone.value = "";
  code.value = "";
  password.value = "";
  needPassword.value = false;
  loginKey.value = "";
  phoneCodeHash.value = "";
  dialogs.value = [];
  searchQuery.value = "";
  activeFilter.value = "all";
  errorMsg.value = "";
}

async function checkStatus() {
  try {
    const status = await getTelegramStatusApi();
    connected.value = !!status.connected;
    connectedPhone.value = status.phone || "";
    if (connected.value) {
      await loadDialogs().catch(() => {});
    }
  } catch {
    connected.value = false;
  }
}

async function onSendCode() {
  const numericApiId = Number(apiId.value || 0);
  const cleanHash = apiHash.value.trim();
  const cleanPhone = phone.value.trim();

  if (!numericApiId || !cleanHash || !cleanPhone) {
    errorMsg.value = "API ID, API Hash va telefon raqamni kiriting";
    return;
  }

  errorMsg.value = "";
  loading.value = true;
  try {
    const res = await sendTelegramCodeApi({
      apiId: numericApiId,
      apiHash: cleanHash,
      phone: cleanPhone,
    });
    loginKey.value = res.loginKey || "";
    phoneCodeHash.value = res.phoneCodeHash || "";
    needPassword.value = false;
    password.value = "";
    step.value = "code";
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "Kod yuborishda xatolik";
  } finally {
    loading.value = false;
  }
}

async function onVerifyCode() {
  const numericApiId = Number(apiId.value || 0);
  const cleanHash = apiHash.value.trim();
  const cleanPhone = phone.value.trim();
  const cleanCode = code.value.trim();
  const cleanPassword = password.value.trim();

  if (!loginKey.value) {
    errorMsg.value = "Kod sessiyasi topilmadi. Qayta kod yuboring";
    return;
  }

  if (!cleanCode) {
    errorMsg.value = "Telegram kodini kiriting";
    return;
  }

  if (needPassword.value && !cleanPassword) {
    errorMsg.value = "2FA parolni kiriting";
    return;
  }

  errorMsg.value = "";
  loading.value = true;
  try {
    const res: any = await verifyTelegramCodeApi({
      loginKey: loginKey.value,
      apiId: numericApiId || undefined,
      apiHash: cleanHash || undefined,
      phone: cleanPhone || undefined,
      code: cleanCode,
      phoneCodeHash: phoneCodeHash.value || undefined,
      password: cleanPassword || undefined,
    });

    if (res?.needPassword) {
      needPassword.value = true;
      errorMsg.value = res?.error || res?.message || "2FA parolni kiriting";
      return;
    }

    if (res && res.ok === false) {
      errorMsg.value = res?.error || res?.message || "Ulanish yakunlanmadi";
      return;
    }

    connected.value = true;
    connectedPhone.value = cleanPhone;
    needPassword.value = false;
    password.value = "";

    await loadDialogs().catch(() => {});
  } catch (err: any) {
    const msg = String(err?.message || "");
    if (err?.needPassword || msg.includes("2FA") || msg.includes("PASSWORD")) {
      needPassword.value = true;
    }
    errorMsg.value = msg || "Tasdiqlashda xatolik";
  } finally {
    loading.value = false;
  }
}

async function loadDialogs() {
  loadingDialogs.value = true;
  if (!loading.value) errorMsg.value = "";
  try {
    const res = await getTelegramDialogsApi();
    dialogs.value = Array.isArray(res) ? res : res.dialogs || [];
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "Dialoglarni yuklashda xatolik";
    throw err;
  } finally {
    loadingDialogs.value = false;
  }
}

async function onDisconnectTelegram() {
  disconnecting.value = true;
  errorMsg.value = "";
  try {
    await disconnectTelegramApi();
    resetAllTelegramState();
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "Akkauntdan chiqishda xatolik";
  } finally {
    disconnecting.value = false;
  }
}

onMounted(checkStatus);
</script>

<style scoped>
.tg-page,
.tg-page * {
  box-sizing: border-box;
}

.tg-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.header-row h2 {
  margin: 0;
}

.status-pill {
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 600;
  background: #fee2e2;
  color: #b91c1c;
}

.status-pill.online {
  background: #dcfce7;
  color: #15803d;
}

.card {
  background: #fff;
  padding: 20px;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
}

.helper-box {
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  padding: 14px 16px;
  border-radius: 10px;
  font-size: 14px;
  margin-bottom: 20px;
}

.helper-box p {
  margin: 6px 0 0;
  line-height: 1.55;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.grid-2 > div {
  min-width: 0;
}

label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 6px;
  color: #374151;
}

input {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 11px 14px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #fff;
}

input:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.btn-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.primary-btn {
  padding: 11px 18px;
  background: #2563eb;
  color: #fff;
  border: none;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
}

.secondary-btn {
  padding: 11px 16px;
  background: #f3f4f6;
  color: #1f2937;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
}

.danger-btn {
  padding: 11px 16px;
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fca5a5;
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
}

.danger-btn:hover:not(:disabled) {
  background: #fee2e2;
}

button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.dialogs-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.toolbar-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.sub-text {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.filters {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.filter-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.chip {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid #d1d5db;
  background: #fff;
  font-size: 13px;
  cursor: pointer;
}

.chip.active {
  background: #111827;
  color: #fff;
  border-color: #111827;
}

.dialog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.dialog-card {
  background: #fff;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.dialog-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.type-badge {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  text-transform: uppercase;
}

.type-badge.group,
.type-badge.supergroup {
  background: #dbeafe;
  color: #1d4ed8;
}

.type-badge.channel {
  background: #f3e8ff;
  color: #7e22ce;
}

.type-badge.user {
  background: #fef3c7;
  color: #b45309;
}

.dialog-title {
  font-weight: 600;
  font-size: 15px;
  word-break: break-word;
}

.dialog-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
  color: #6b7280;
  flex-wrap: wrap;
}

.empty-box {
  background: #fff;
  padding: 24px;
  text-align: center;
  border-radius: 10px;
  color: #6b7280;
}

.error {
  color: #dc2626;
  font-size: 13px;
  margin: 0;
}

@media (max-width: 640px) {
  .card {
    padding: 16px;
  }

  .grid-2 {
    grid-template-columns: 1fr;
    gap: 14px;
  }
}
</style>