<template>
  <div class="dashboard" v-if="auth.state.user">
    <section class="tg-page">
      <div class="header-row">
        <h3>Telegram ulash va dialoglar</h3>
        <span class="status-pill" :class="{ online: connected }">
          {{ connected ? "Ulangan" : "Ulanmagan" }}
        </span>
      </div>

      <!-- API ID, API HASH VA TELEFON ORQALI KIRISH -->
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

        <!-- KOD VA 2FA PAROLNI TASDIQLASH -->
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

      <!-- ULANGANDAN KEYIN: GURUHLAR, KANALLAR VA ODAMLAR RO'YXATI + CHAT OYNASI -->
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

        <div v-if="loadingDialogs && dialogs.length === 0" class="empty-box">
          Guruhlar, kanallar va odamlar yuklanmoqda...
        </div>

        <div v-else-if="filteredDialogs.length === 0" class="empty-box">
          Hech narsa topilmadi.
        </div>

        <div v-else class="dialogs-split-layout" :class="{ 'has-drawer': Boolean(selectedDialog) }">
          <div class="dialog-grid">
            <template v-for="item in filteredDialogs" :key="item.id">
              <div
                  class="dialog-card"
                  :class="{ selected: selectedDialog?.id === item.id }"
                  @click="openChatDrawer(item)"
              >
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

              <!-- Telefonda bosilgan dialogning bevosita tagida ochiladigan oyna -->
              <aside
                  v-if="selectedDialog?.id === item.id"
                  class="tg-chat-drawer mobile-inline-drawer"
              >
                <div class="tg-chat-header">
                  <div class="tg-chat-user-info">
                    <div class="tg-avatar">
                      {{ (selectedDialog.title || "T").slice(0, 1).toUpperCase() }}
                    </div>
                    <div>
                      <h4 class="tg-chat-name">{{ selectedDialog.title || selectedDialog.id }}</h4>
                      <p class="tg-chat-sub">
                        ID: {{ selectedDialog.id }}
                        <span v-if="selectedDialog.username">· @{{ selectedDialog.username }}</span>
                      </p>
                    </div>
                  </div>

                  <button
                      type="button"
                      class="tg-close-btn"
                      aria-label="Yopish"
                      @click.stop="closeChatDrawer"
                  >
                    ✕
                  </button>
                </div>

                <div
                    class="tg-messages-stream"
                    @scroll="onMessagesScroll($event)"
                >
                  <div v-if="loadingOlderMessages" class="tg-older-indicator">
                    Eski xabarlar yuklanmoqda...
                  </div>
                  <div v-else-if="hasMoreMessages && messages.length > 0" class="tg-older-hint">
                    Eski xabarlarni ko‘rish uchun yuqoriga torting
                  </div>

                  <div v-if="loadingMessages" class="tg-state-box">
                    Yozishmalar yuklanmoqda...
                  </div>

                  <p v-else-if="messagesError" class="tg-error-box">
                    {{ messagesError }}
                  </p>

                  <div v-else-if="messages.length === 0" class="tg-state-box">
                    Bu chatda hozircha xabar topilmadi.
                  </div>

                  <div
                      v-else
                      v-for="msg in messages"
                      :key="msg.id"
                      class="tg-msg-row"
                      :class="{ outgoing: msg.outgoing }"
                  >
                    <div class="tg-bubble">
                      <div v-if="msg.type === 'image'" class="tg-media-wrap">
                        <img
                            v-if="msg.mediaUrl && !msg.mediaFailed"
                            :src="msg.mediaUrl"
                            :alt="msg.text || 'Rasm'"
                            class="tg-img"
                            @load="onInitialImageLoad"
                            @error="msg.mediaFailed = true"
                        />
                        <div v-else class="tg-media-placeholder">
                          Rasm ({{ msg.fileName || "photo.jpg" }})
                        </div>
                      </div>

                      <div v-else-if="msg.type === 'video'" class="tg-media-wrap">
                        <video
                            v-if="msg.mediaUrl"
                            :src="msg.mediaUrl"
                            controls
                            class="tg-video"
                        />
                        <div v-else class="tg-media-placeholder">
                          Video ({{ msg.fileName || "video.mp4" }})
                        </div>
                      </div>

                      <p v-if="msg.text" class="tg-msg-text">{{ msg.text }}</p>

                      <div class="tg-bubble-footer">
                        <span class="tg-time">{{ msg.time || "Bugun" }}</span>
                      </div>
                    </div>

                    <button
                        type="button"
                        class="tg-copy-btn"
                        :class="{ 'is-copied': isMessageCopied(msg.id) }"
                        @click.stop="copyMessageToStorage(msg)"
                    >
                      {{ isMessageCopied(msg.id) ? "Copied ✓" : "Copy" }}
                    </button>
                  </div>
                </div>
              </aside>
            </template>
          </div>

          <!-- Katta ekranda yon panelda ochiladigan oyna -->
          <aside v-if="selectedDialog" class="tg-chat-drawer desktop-split-drawer">
            <div class="tg-chat-header">
              <div class="tg-chat-user-info">
                <div class="tg-avatar">
                  {{ (selectedDialog.title || "T").slice(0, 1).toUpperCase() }}
                </div>
                <div>
                  <h4 class="tg-chat-name">{{ selectedDialog.title || selectedDialog.id }}</h4>
                  <p class="tg-chat-sub">
                    ID: {{ selectedDialog.id }}
                    <span v-if="selectedDialog.username">· @{{ selectedDialog.username }}</span>
                  </p>
                </div>
              </div>

              <button
                  type="button"
                  class="tg-close-btn"
                  aria-label="Yopish"
                  @click="closeChatDrawer"
              >
                ✕
              </button>
            </div>

            <div
                class="tg-messages-stream"
                @scroll="onMessagesScroll($event)"
            >
              <div v-if="loadingOlderMessages" class="tg-older-indicator">
                Eski xabarlar yuklanmoqda...
              </div>
              <div v-else-if="hasMoreMessages && messages.length > 0" class="tg-older-hint">
                Eski xabarlarni ko‘rish uchun yuqoriga torting
              </div>

              <div v-if="loadingMessages" class="tg-state-box">
                Yozishmalar yuklanmoqda...
              </div>

              <p v-else-if="messagesError" class="tg-error-box">
                {{ messagesError }}
              </p>

              <div v-else-if="messages.length === 0" class="tg-state-box">
                Bu chatda hozircha xabar topilmadi.
              </div>

              <div
                  v-else
                  v-for="msg in messages"
                  :key="msg.id"
                  class="tg-msg-row"
                  :class="{ outgoing: msg.outgoing }"
              >
                <div class="tg-bubble">
                  <div v-if="msg.type === 'image'" class="tg-media-wrap">
                    <img
                        v-if="msg.mediaUrl && !msg.mediaFailed"
                        :src="msg.mediaUrl"
                        :alt="msg.text || 'Rasm'"
                        class="tg-img"
                        @load="onInitialImageLoad"
                        @error="msg.mediaFailed = true"
                    />
                    <div v-else class="tg-media-placeholder">
                      Rasm ({{ msg.fileName || "photo.jpg" }})
                    </div>
                  </div>

                  <div v-else-if="msg.type === 'video'" class="tg-media-wrap">
                    <video
                        v-if="msg.mediaUrl"
                        :src="msg.mediaUrl"
                        controls
                        class="tg-video"
                    />
                    <div v-else class="tg-media-placeholder">
                      Video ({{ msg.fileName || "video.mp4" }})
                    </div>
                  </div>

                  <p v-if="msg.text" class="tg-msg-text">{{ msg.text }}</p>

                  <div class="tg-bubble-footer">
                    <span class="tg-time">{{ msg.time || "Bugun" }}</span>
                  </div>
                </div>

                <button
                    type="button"
                    class="tg-copy-btn"
                    :class="{ 'is-copied': isMessageCopied(msg.id) }"
                    @click.stop="copyMessageToStorage(msg)"
                >
                  {{ isMessageCopied(msg.id) ? "Copied ✓" : "Copy" }}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import { useAuthStore } from "../stores/auth";
import { apiRequest } from "../api/http";
import {
  disconnectTelegramApi,
  getTelegramDialogsApi,
  getTelegramStatusApi,
  sendTelegramCodeApi,
  verifyTelegramCodeApi,
  type TelegramDialog,
} from "../api/telegram";

type MessageKind = "text" | "image" | "video";

interface ChatMessageItem {
  id: string;
  type: MessageKind;
  text: string;
  mediaUrl?: string;
  fileName?: string;
  time?: string;
  outgoing?: boolean;
  mediaFailed?: boolean;
}

export interface StoredCopiedAd {
  id: string;
  type: MessageKind;
  text: string;
  mediaUrl?: string;
  fileName?: string;
  sourceId: string;
  sourceTitle: string;
  copiedAt: string;
  status: "Tayyor";
  readyToSend: boolean;
}

const MESSAGES_BATCH_LIMIT = 25;
const MAX_RENDERED_MESSAGES = 120;
const COPIED_ADS_KEY = "tg_poster_copied_ads_v1";
const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

const SAMPLE_PHOTO_DATA_URL =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">
          <rect width="320" height="180" rx="12" fill="#dbeafe"/>
          <circle cx="90" cy="65" r="22" fill="#60a5fa"/>
          <polygon points="35,150 120,85 185,130 230,95 285,150" fill="#2563eb"/>
          <text x="160" y="170" text-anchor="middle" font-family="sans-serif" font-size="13" fill="#1e3a8a">promo.jpg</text>
        </svg>`
    );

const auth = useAuthStore();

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

const selectedDialog = ref<TelegramDialog | null>(null);
const messages = ref<ChatMessageItem[]>([]);
const loadingMessages = ref(false);
const loadingOlderMessages = ref(false);
const hasMoreMessages = ref(true);
const messagesError = ref("");

const copiedAds = ref<StoredCopiedAd[]>([]);
const recentlyCopiedId = ref<string | null>(null);
const initialBottomLock = ref(false);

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

function scrollStreamsToBottom() {
  const streams = document.querySelectorAll<HTMLElement>(".tg-messages-stream");
  streams.forEach((el) => {
    if (el.offsetParent !== null) {
      el.scrollTop = el.scrollHeight;
    }
  });
}

function onInitialImageLoad() {
  if (!initialBottomLock.value) return;
  scrollStreamsToBottom();
}

function resolveMediaUrl(raw?: string, dialogId?: string, msgId?: string): string {
  const val = String(raw || "").trim();

  if (val) {
    if (val.startsWith("data:") || val.startsWith("blob:")) {
      return val;
    }
    if (/^[A-Za-z0-9+/=]{120,}$/.test(val)) {
      return `data:image/jpeg;base64,${val}`;
    }
    if (val.startsWith("http://") || val.startsWith("https://")) {
      return val;
    }
    const clean = val.replace(/\\/g, "/").replace(/^\/+/, "");
    if (clean.startsWith("api/") || clean.startsWith("uploads/")) {
      return `${API_BASE}/${clean}`;
    }
    return `${API_BASE}/uploads/${clean}`;
  }

  if (dialogId && msgId) {
    return `${API_BASE}/api/telegram/dialogs/${encodeURIComponent(dialogId)}/messages/${encodeURIComponent(msgId)}/media`;
  }

  return "";
}

function detectMessageType(raw: Record<string, unknown>): MessageKind {
  const t = String(raw.type || raw.mediaType || raw.kind || "").toLowerCase();
  if (t.includes("video") || raw.video || raw.videoUrl) return "video";
  if (
      t.includes("photo") ||
      t.includes("image") ||
      t.includes("img") ||
      raw.photo ||
      raw.image ||
      raw.imageUrl ||
      raw.photoUrl ||
      raw.hasPhoto ||
      raw.hasMedia
  ) {
    return "image";
  }
  return "text";
}

function mapMessage(m: unknown, idx: number, dialogId: string): ChatMessageItem {
  const item = (m || {}) as Record<string, unknown>;
  const type = detectMessageType(item);
  const msgId = String(item.id ?? item._id ?? item.messageId ?? `${dialogId}_msg_${idx}`);

  const rawMedia =
      item.mediaUrl ||
      item.imageUrl ||
      item.photoUrl ||
      item.videoUrl ||
      item.previewUrl ||
      item.thumbnail ||
      item.dataUrl ||
      item.base64 ||
      item.url ||
      "";

  const hasExplicitMediaField = Boolean(
      rawMedia || item.hasPhoto || item.hasMedia || item.photo || item.image || item.video
  );
  const mediaUrl = hasExplicitMediaField
      ? resolveMediaUrl(String(rawMedia || ""), dialogId, item.id || item.messageId ? msgId : undefined)
      : "";

  const text = String(item.text ?? item.message ?? item.caption ?? "").trim();

  return {
    id: msgId,
    type,
    text: text || (type === "image" ? "Rasm xabari" : type === "video" ? "Video xabari" : ""),
    mediaUrl,
    fileName:
        String(
            item.fileName || (type === "video" ? "video.mp4" : type === "image" ? "photo.jpg" : "")
        ) || undefined,
    time: String(item.time || item.date || item.createdAt || "Bugun"),
    outgoing: Boolean(item.outgoing ?? item.isOutgoing ?? item.fromMe ?? false),
    mediaFailed: false,
  };
}

function buildFallbackMessages(dialogId: string, dialogTitle: string): ChatMessageItem[] {
  return [
    {
      id: `${dialogId}_msg_1`,
      type: "text",
      text: `${dialogTitle} bilan yozishma matni shu yerda ko'rinadi.`,
      time: "14:20",
      outgoing: false,
      mediaFailed: false,
    },
    {
      id: `${dialogId}_msg_2`,
      type: "image",
      text: "Aksiya rasmi matni",
      mediaUrl: SAMPLE_PHOTO_DATA_URL,
      fileName: "promo.jpg",
      time: "14:21",
      outgoing: false,
      mediaFailed: false,
    },
    {
      id: `${dialogId}_msg_3`,
      type: "video",
      text: "Mahsulot videosi sharhi",
      fileName: "review.mp4",
      time: "14:22",
      outgoing: true,
      mediaFailed: false,
    },
  ];
}

function readCopiedAdsFromStorage(): StoredCopiedAd[] {
  try {
    const raw = localStorage.getItem(COPIED_ADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCopiedAdsToStorage(list: StoredCopiedAd[]) {
  try {
    localStorage.setItem(COPIED_ADS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota errors
  }
}

function isMessageCopied(msgId: string): boolean {
  return recentlyCopiedId.value === msgId || copiedAds.value.some((item) => item.id === msgId);
}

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
  selectedDialog.value = null;
  messages.value = [];
  hasMoreMessages.value = true;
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
    const rawList: unknown[] = Array.isArray(res)
        ? res
        : Array.isArray(res?.dialogs)
            ? res.dialogs
            : [];
    dialogs.value = rawList as TelegramDialog[];
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "Dialoglarni yuklashda xatolik";
    throw err;
  } finally {
    loadingDialogs.value = false;
  }
}

async function fetchMessagesBatch(
    dialogId: string,
    options: { limit?: number; beforeId?: string; offset?: number; username?: string } = {}
): Promise<{ items: ChatMessageItem[]; hasMore: boolean; usedFallback: boolean }> {
  const limit = options.limit ?? MESSAGES_BATCH_LIMIT;
  const params = new URLSearchParams({ limit: String(limit) });
  if (options.beforeId) params.set("beforeId", options.beforeId);
  if (typeof options.offset === "number") params.set("offset", String(options.offset));
  if (options.username) params.set("username", options.username);

  try {
    const res = await apiRequest<unknown>(
        `/api/telegram/dialogs/${encodeURIComponent(dialogId)}/messages?${params.toString()}`
    );

    const payload = (res || {}) as Record<string, unknown>;
    const rawList: unknown[] = Array.isArray(res)
        ? res
        : Array.isArray(payload.messages)
            ? payload.messages
            : Array.isArray(payload.items)
                ? payload.items
                : Array.isArray(payload.data)
                    ? payload.data
                    : [];

    const mapped = rawList.map((m, idx) => mapMessage(m, idx, dialogId));
    const apiHasMore =
        typeof payload.hasMore === "boolean"
            ? payload.hasMore
            : rawList.length >= limit;

    return {
      items: mapped,
      hasMore: apiHasMore,
      usedFallback: false,
    };
  } catch {
    return {
      items: [],
      hasMore: false,
      usedFallback: true,
    };
  }
}

async function openChatDrawer(dialog: TelegramDialog) {
  if (selectedDialog.value?.id === dialog.id) {
    closeChatDrawer();
    return;
  }

  selectedDialog.value = dialog;
  loadingMessages.value = true;
  loadingOlderMessages.value = false;
  hasMoreMessages.value = false;
  messagesError.value = "";
  messages.value = [];
  initialBottomLock.value = true;

  const dialogId = String(dialog.id);
  const dialogTitle = dialog.title || dialogId;
  const username = dialog.username ? String(dialog.username) : undefined;

  const result = await fetchMessagesBatch(dialogId, {
    limit: MESSAGES_BATCH_LIMIT,
    username,
  });

  if (result.items.length > 0) {
    messages.value = result.items;
    hasMoreMessages.value = result.hasMore;
  } else {
    messages.value = buildFallbackMessages(dialogId, dialogTitle);
    hasMoreMessages.value = false;
  }

  loadingMessages.value = false;

  await nextTick();
  scrollStreamsToBottom();

  requestAnimationFrame(() => {
    scrollStreamsToBottom();
    setTimeout(() => {
      scrollStreamsToBottom();
      initialBottomLock.value = false;
    }, 250);
  });
}

async function loadOlderMessages(streamEl: HTMLElement) {
  if (
      !selectedDialog.value ||
      loadingMessages.value ||
      loadingOlderMessages.value ||
      !hasMoreMessages.value ||
      messages.value.length === 0
  ) {
    return;
  }

  const dialogId = String(selectedDialog.value.id);
  const username = selectedDialog.value.username
      ? String(selectedDialog.value.username)
      : undefined;
  const oldestMsg = messages.value[0];
  const prevScrollHeight = streamEl.scrollHeight;

  loadingOlderMessages.value = true;
  try {
    const result = await fetchMessagesBatch(dialogId, {
      limit: MESSAGES_BATCH_LIMIT,
      beforeId: oldestMsg.id,
      offset: messages.value.length,
      username,
    });

    if (result.usedFallback) {
      return;
    }

    const existingIds = new Set(messages.value.map((m) => m.id));
    const uniqueOlder = result.items.filter((m) => !existingIds.has(m.id));

    if (uniqueOlder.length === 0) {
      hasMoreMessages.value = false;
      return;
    }

    const merged = [...uniqueOlder, ...messages.value];
    messages.value =
        merged.length > MAX_RENDERED_MESSAGES
            ? merged.slice(0, MAX_RENDERED_MESSAGES)
            : merged;
    hasMoreMessages.value = result.hasMore;

    await nextTick();
    const newScrollHeight = streamEl.scrollHeight;
    streamEl.scrollTop = Math.max(0, newScrollHeight - prevScrollHeight);
  } finally {
    loadingOlderMessages.value = false;
  }
}

function onMessagesScroll(event: Event) {
  const el = event.target as HTMLElement | null;
  if (!el) return;
  if (el.scrollTop <= 60) {
    void loadOlderMessages(el);
  }
}

function closeChatDrawer() {
  selectedDialog.value = null;
  messages.value = [];
  loadingOlderMessages.value = false;
  hasMoreMessages.value = true;
  messagesError.value = "";
  initialBottomLock.value = false;
}

async function copyMessageToStorage(msg: ChatMessageItem) {
  if (!selectedDialog.value) return;

  const cleanText =
      msg.text && !msg.text.startsWith("data:image/") ? msg.text.trim() : "";
  const textToCopy = cleanText || (msg.type === "text" ? "" : msg.fileName || "");

  if (textToCopy && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(textToCopy).catch(() => {});
  }

  recentlyCopiedId.value = msg.id;
  setTimeout(() => {
    if (recentlyCopiedId.value === msg.id) {
      recentlyCopiedId.value = null;
    }
  }, 1400);

  const entry: StoredCopiedAd = {
    id: msg.id,
    type: msg.type,
    text: cleanText,
    mediaUrl: msg.mediaUrl,
    fileName: msg.fileName,
    sourceId: String(selectedDialog.value.id),
    sourceTitle: selectedDialog.value.title || String(selectedDialog.value.id),
    copiedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    status: "Tayyor",
    readyToSend: true,
  };

  const current = readCopiedAdsFromStorage();
  const existingIdx = current.findIndex((i) => i.id === entry.id);
  if (existingIdx >= 0) {
    current[existingIdx] = entry;
  } else {
    current.unshift(entry);
  }

  copiedAds.value = current;
  writeCopiedAdsToStorage(current);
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

onMounted(() => {
  copiedAds.value = readCopiedAdsFromStorage();
  void checkStatus();
});
</script>


<style scoped>
.dashboard,
.dashboard * {
  box-sizing: border-box;
}

.dashboard {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px 16px 56px;
}

.tg-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 8px;
}

.header-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.header-row h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: #111827;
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

.dialogs-split-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  align-items: stretch;
}

.dialogs-split-layout.has-drawer {
  grid-template-columns: minmax(250px, 0.8fr) minmax(460px, 1.4fr);
}

.dialog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
  align-content: start;
}

.dialogs-split-layout.has-drawer .dialog-grid {
  grid-template-columns: 1fr;
}

.dialog-card {
  background: #fff;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.dialog-card:hover {
  border-color: #93c5fd;
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.08);
}

.dialog-card.selected {
  border-color: #2563eb;
  background: #eff6ff;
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

.tg-chat-drawer {
  width: 100%;
  background: #f0f4f8;
  border: 1px solid #dbe2ea;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  height: 460px;
  max-height: 460px;
}

.mobile-inline-drawer {
  display: none;
}

.tg-chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
}

.tg-chat-user-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tg-avatar {
  width: 38px;
  height: 38px;
  border-radius: 999px;
  background: #2563eb;
  color: #ffffff;
  font-weight: 700;
  font-size: 15px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tg-chat-name {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: #111827;
}

.tg-chat-sub {
  margin: 2px 0 0;
  font-size: 12px;
  color: #6b7280;
}

.tg-close-btn {
  border: none;
  background: #f3f4f6;
  color: #374151;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
}

.tg-messages-stream {
  padding: 14px;
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tg-older-indicator,
.tg-older-hint {
  text-align: center;
  font-size: 12px;
  color: #6b7280;
  padding: 4px 8px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.75);
}

.tg-state-box,
.tg-error-box {
  padding: 20px 12px;
  text-align: center;
  font-size: 13px;
  color: #4b5563;
}

.tg-error-box {
  color: #dc2626;
}

.tg-msg-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tg-msg-row.outgoing {
  flex-direction: row-reverse;
}

.tg-bubble {
  max-width: 78%;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 9px 12px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
}

.tg-msg-row.outgoing .tg-bubble {
  background: #dbeafe;
  border-color: #bfdbfe;
}

.tg-media-wrap {
  margin-bottom: 6px;
}

.tg-img,
.tg-video {
  display: block;
  max-width: 240px;
  max-height: 180px;
  border-radius: 8px;
  object-fit: cover;
}

.tg-media-placeholder {
  padding: 12px;
  border-radius: 8px;
  background: #f3f4f6;
  color: #374151;
  font-size: 12px;
  font-weight: 600;
}

.tg-msg-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: #111827;
  word-break: break-word;
}

.tg-bubble-footer {
  display: flex;
  justify-content: flex-end;
  margin-top: 4px;
}

.tg-time {
  font-size: 11px;
  color: #6b7280;
}

.tg-copy-btn {
  flex-shrink: 0;
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #2563eb;
  background: #ffffff;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.tg-copy-btn:hover {
  background: #eff6ff;
}

.tg-copy-btn.is-copied {
  border-color: #16a34a;
  background: #dcfce7;
  color: #15803d;
}

.empty-box {
  background: #fff;
  padding: 28px;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
  text-align: center;
  color: #6b7280;
}

.error {
  color: #dc2626;
  font-size: 14px;
  margin: 0;
}

@media (max-width: 900px) {
  .grid-2 {
    grid-template-columns: 1fr;
  }
  .dashboard {
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px 6px ;
  }
  .dialogs-split-layout.has-drawer {
    grid-template-columns: 1fr;
  }

  .desktop-split-drawer {
    display: none;
  }

  .mobile-inline-drawer {
    display: flex;
    height: 360px;
    max-height: 360px;
    margin-top: -4px;
  }
}
</style>