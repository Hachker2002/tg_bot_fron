<template>
  <div class="dashboard" v-if="auth.state.user">
    <!-- "Akkaunt ulangan" kartasining PASTIDA chiqadigan reklama banneri (faqat oddiy userda) -->
    <PromoBannerBar v-if="!isAdminUser" />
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

      <!-- ULANGANDAN KEYIN: AKKAUNT ULANDI + DIALOGLAR -->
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
                            loading="lazy"
                            @load="onInitialImageLoad"
                            @error="msg.mediaFailed = true"
                        />
                        <div v-else class="tg-media-placeholder">
                          Rasm ({{ msg.fileName || "photo.jpg" }})
                        </div>
                      </div>

                      <div v-else-if="msg.type === 'gif'" class="tg-media-wrap">
                        <video
                            v-if="msg.mediaUrl && !msg.mediaFailed"
                            :src="msg.mediaUrl"
                            class="tg-video tg-gif"
                            autoplay
                            loop
                            muted
                            playsinline
                            @loadeddata="onInitialImageLoad"
                            @error="msg.mediaFailed = true"
                        />
                        <div v-else class="tg-media-placeholder">
                          GIF ({{ msg.fileName || "animation.gif" }})
                        </div>
                      </div>

                      <div v-else-if="msg.type === 'video'" class="tg-media-wrap">
                        <video
                            v-if="msg.mediaUrl && !msg.mediaFailed"
                            :src="msg.mediaUrl"
                            controls
                            preload="metadata"
                            playsinline
                            class="tg-video"
                            @loadedmetadata="onInitialImageLoad"
                            @error="msg.mediaFailed = true"
                        />
                        <div v-else class="tg-media-placeholder">
                          Video ({{ msg.fileName || "video.mp4" }})
                        </div>
                      </div>

                      <div v-else-if="msg.type === 'file'" class="tg-media-wrap">
                        <a
                            v-if="msg.mediaUrl"
                            :href="msg.mediaUrl"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="tg-file-link"
                        >
                          {{ msg.fileName || "Faylni ochish" }}
                        </a>
                        <div v-else class="tg-media-placeholder">
                          Fayl ({{ msg.fileName || "attachment" }})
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
                        loading="lazy"
                        @load="onInitialImageLoad"
                        @error="msg.mediaFailed = true"
                    />
                    <div v-else class="tg-media-placeholder">
                      Rasm ({{ msg.fileName || "photo.jpg" }})
                    </div>
                  </div>

                  <div v-else-if="msg.type === 'gif'" class="tg-media-wrap">
                    <video
                        v-if="msg.mediaUrl && !msg.mediaFailed"
                        :src="msg.mediaUrl"
                        class="tg-video tg-gif"
                        autoplay
                        loop
                        muted
                        playsinline
                        @loadeddata="onInitialImageLoad"
                        @error="msg.mediaFailed = true"
                    />
                    <div v-else class="tg-media-placeholder">
                      GIF ({{ msg.fileName || "animation.gif" }})
                    </div>
                  </div>

                  <div v-else-if="msg.type === 'video'" class="tg-media-wrap">
                    <video
                        v-if="msg.mediaUrl && !msg.mediaFailed"
                        :src="msg.mediaUrl"
                        controls
                        preload="metadata"
                        playsinline
                        class="tg-video"
                        @loadedmetadata="onInitialImageLoad"
                        @error="msg.mediaFailed = true"
                    />
                    <div v-else class="tg-media-placeholder">
                      Video ({{ msg.fileName || "video.mp4" }})
                    </div>
                  </div>

                  <div v-else-if="msg.type === 'file'" class="tg-media-wrap">
                    <a
                        v-if="msg.mediaUrl"
                        :href="msg.mediaUrl"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="tg-file-link"
                    >
                      {{ msg.fileName || "Faylni ochish" }}
                    </a>
                    <div v-else class="tg-media-placeholder">
                      Fayl ({{ msg.fileName || "attachment" }})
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
import PromoBannerBar from "../components/PromoBannerBar.vue";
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

type MessageKind = "text" | "image" | "gif" | "video" | "file";

interface ChatMessageItem {
  id: string;
  type: MessageKind;
  mimeType?: string;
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

const MESSAGES_BATCH_LIMIT = 15;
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

const isAdminUser = computed(() => {
  return String(auth.state.user?.role || "").toLowerCase() === "admin";
});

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

const copiedAds = ref<StoredCopiedAd[]>(readCopiedAdsFromStorage());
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

function appendMediaAuthToken(url: string): string {
  if (!url || url.startsWith("data:") || url.startsWith("blob:")) return url;
  const rawToken =
      localStorage.getItem("token") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("auth_token") ||
      "";
  const token = String(rawToken).trim();
  if (!token || url.includes("token=")) return url;
  const joiner = url.includes("?") ? "&" : "?";
  return `${url}${joiner}token=${encodeURIComponent(token)}`;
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
      return appendMediaAuthToken(val);
    }
    const clean = val.replace(/\\/g, "/").replace(/^\/+/, "");
    if (clean.startsWith("api/") || clean.startsWith("uploads/")) {
      return appendMediaAuthToken(`${API_BASE}/${clean}`);
    }
    return appendMediaAuthToken(`${API_BASE}/uploads/${clean}`);
  }

  if (dialogId && msgId) {
    return appendMediaAuthToken(
        `${API_BASE}/api/telegram/dialogs/${encodeURIComponent(dialogId)}/messages/${encodeURIComponent(msgId)}/media`
    );
  }

  return "";
}

function detectMessageType(raw: Record<string, unknown>): MessageKind {
  const t = String(raw.type || raw.mediaType || raw.kind || "").toLowerCase();
  const mime = String(raw.mimeType || "").toLowerCase();
  const fileName = String(raw.fileName || "").toLowerCase();

  if (
      t === "gif" ||
      t.includes("gif") ||
      Boolean(raw.isGif) ||
      Boolean(raw.animated) ||
      mime === "image/gif" ||
      fileName.endsWith(".gif")
  ) {
    return "gif";
  }

  if (
      t === "video" ||
      t.includes("video") ||
      Boolean(raw.video) ||
      Boolean(raw.videoUrl) ||
      mime.startsWith("video/")
  ) {
    return "video";
  }

  if (
      t === "image" ||
      t === "photo" ||
      t.includes("photo") ||
      t.includes("image") ||
      t.includes("img") ||
      Boolean(raw.photo) ||
      Boolean(raw.image) ||
      Boolean(raw.imageUrl) ||
      Boolean(raw.photoUrl) ||
      Boolean(raw.hasPhoto) ||
      Boolean(raw.hasMedia) ||
      mime.startsWith("image/")
  ) {
    return "image";
  }

  if (
      t === "file" ||
      t.includes("file") ||
      t.includes("document") ||
      Boolean(raw.document) ||
      Boolean(raw.fileName)
  ) {
    return "file";
  }

  return "text";
}

function mapMessage(m: unknown, idx: number, dialogId: string): ChatMessageItem {
  const item = (m || {}) as Record<string, unknown>;
  const type = detectMessageType(item);
  const msgId = String(item.id ?? item._id ?? item.messageId ?? `${dialogId}_msg_${idx}`);
  const mimeType = item.mimeType ? String(item.mimeType) : undefined;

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
      rawMedia ||
      item.hasPhoto ||
      item.hasMedia ||
      item.photo ||
      item.image ||
      item.video ||
      item.document ||
      type === "gif" ||
      type === "video" ||
      type === "file"
  );

  const mediaUrl = hasExplicitMediaField
      ? resolveMediaUrl(
          String(rawMedia || ""),
          dialogId,
          item.id || item.messageId ? msgId : undefined
      )
      : "";

  const text = String(item.text ?? item.message ?? item.caption ?? "").trim();
  const defaultFileName =
      type === "gif"
          ? "animation.gif"
          : type === "video"
              ? "video.mp4"
              : type === "image"
                  ? "photo.jpg"
                  : type === "file"
                      ? "attachment"
                      : "";

  return {
    id: msgId,
    type,
    mimeType,
    text:
        text ||
        (type === "image"
            ? "Rasm xabari"
            : type === "gif"
                ? "GIF animatsiya"
                : type === "video"
                    ? "Video xabari"
                    : type === "file"
                        ? "Fayl xabari"
                        : ""),
    mediaUrl,
    fileName: String(item.fileName || defaultFileName) || undefined,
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

function closeChatDrawer() {
  selectedDialog.value = null;
  messages.value = [];
  messagesError.value = "";
  loadingMessages.value = false;
  loadingOlderMessages.value = false;
  initialBottomLock.value = false;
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
    ).catch(async () => {
      return await apiRequest<unknown>("/api/broadcast/messages", {
        method: "POST",
        body: JSON.stringify({
          dialogId,
          peerId: dialogId,
          username: options.username,
          limit,
          beforeId: options.beforeId,
          offset: options.offset,
        }),
      });
    });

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

async function copyMessageToStorage(msg: ChatMessageItem) {
  if (!selectedDialog.value) return;
  const cleanText = msg.text && !msg.text.startsWith("data:image/") ? msg.text.trim() : "";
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

onMounted(() => {
  copiedAds.value = readCopiedAdsFromStorage();
  void checkStatus();
});
</script>


<style scoped>
.dashboard {
  padding: 4px 0 24px;
}

.tg-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  color: #0f172a;
}

.status-pill {
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: #fee2e2;
  color: #b91c1c;
}

.status-pill.online {
  background: #dcfce7;
  color: #15803d;
}

.card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  padding: 20px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
}

.helper-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px 14px;
  margin-bottom: 16px;
  font-size: 13px;
  color: #334155;
}

.helper-box p {
  margin: 6px 0 0;
  line-height: 1.5;
}

.helper-box a {
  color: #2563eb;
  font-weight: 600;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

label {
  display: block;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  margin-bottom: 5px;
}

input[type="number"],
input[type="text"],
input[type="tel"],
input[type="password"],
input[type="search"] {
  width: 100%;
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 14px;
  color: #0f172a;
  background: #ffffff;
  box-sizing: border-box;
}

.sub-text {
  margin: 4px 0 0;
  font-size: 13px;
  color: #64748b;
}

.error {
  margin: 0;
  padding: 10px 12px;
  border-radius: 10px;
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
  font-size: 13px;
}

.btn-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.primary-btn {
  padding: 9px 16px;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.primary-btn:hover:not(:disabled) {
  background: #1d4ed8;
}

.primary-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.secondary-btn {
  padding: 9px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.danger-btn {
  padding: 9px 14px;
  border: 1px solid #fecaca;
  border-radius: 10px;
  background: #fef2f2;
  color: #dc2626;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.danger-btn:hover:not(:disabled) {
  background: #fee2e2;
}

.danger-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.dialogs-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.toolbar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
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
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.chip.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.empty-box {
  padding: 24px 16px;
  text-align: center;
  color: #64748b;
  font-size: 13px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
}

.dialogs-split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.dialogs-split-layout.has-drawer {
  grid-template-columns: minmax(0, 1.15fr) minmax(360px, 0.85fr);
}

.dialog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 12px;
}

.dialog-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 14px;
  cursor: pointer;
  min-width: 0;
  overflow: hidden;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.dialog-card:hover {
  border-color: #93c5fd;
  box-shadow: 0 6px 16px rgba(37, 99, 235, 0.08);
}

.dialog-card.selected {
  border-color: #2563eb;
  background: #eff6ff;
}

.dialog-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.type-badge {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}

.type-badge.group,
.type-badge.supergroup {
  background: #dbeafe;
  color: #1d4ed8;
}

.type-badge.channel {
  background: #fef3c7;
  color: #b45309;
}

.type-badge.user {
  background: #dcfce7;
  color: #15803d;
}

.dialog-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
  margin-bottom: 6px;
  word-break: break-word;
}

.dialog-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  color: #64748b;
}

.dialog-meta span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 55%;
}

.tg-chat-drawer {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: 620px;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
}

.mobile-inline-drawer {
  display: none;
}

.tg-chat-header {
  padding: 12px 16px;
  background: #f8fafc;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tg-chat-user-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.tg-avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: #2563eb;
  color: #ffffff;
  font-weight: 700;
  font-size: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.tg-chat-name {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.tg-chat-sub {
  margin: 2px 0 0;
  font-size: 11px;
  color: #64748b;
}

.tg-close-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  cursor: pointer;
}

.tg-messages-stream {
  padding: 14px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #f1f5f9;
  flex: 1;
  min-height: 0;
}

.tg-older-indicator,
.tg-older-hint,
.tg-state-box {
  text-align: center;
  font-size: 12px;
  color: #64748b;
  padding: 6px;
}

.tg-error-box {
  margin: 0;
  text-align: center;
  font-size: 12px;
  color: #dc2626;
}

.tg-msg-row {
  display: flex;
  align-items: flex-end;
  gap: 6px;
}

.tg-msg-row.outgoing {
  justify-content: flex-end;
}

.tg-bubble {
  max-width: 82%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 9px 12px;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04);
}

.tg-msg-row.outgoing .tg-bubble {
  background: #dbeafe;
  border-color: #bfdbfe;
}

.tg-media-wrap {
  margin-bottom: 6px;
}

.tg-img {
  display: block;
  max-width: 100%;
  width: 260px;
  max-height: 360px;
  border-radius: 10px;
  object-fit: cover;
  background: #000;
}

.tg-video {
  display: block;
  max-width: 100%;
  width: 260px;
  max-height: 360px;
  border-radius: 10px;
  object-fit: cover;
  background: #000;
}

.tg-file-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 8px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 600;
  text-decoration: none;
  word-break: break-word;
}

.tg-file-link:hover {
  background: #dbeafe;
}

.tg-media-placeholder {
  padding: 10px 12px;
  border-radius: 8px;
  background: #e2e8f0;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
}

.tg-msg-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: #0f172a;
  white-space: pre-wrap;
  word-break: break-word;
}

.tg-bubble-footer {
  margin-top: 4px;
  display: flex;
  justify-content: flex-end;
}

.tg-time {
  font-size: 10px;
  color: #64748b;
}

.tg-copy-btn {
  padding: 5px 9px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}

.tg-copy-btn.is-copied {
  background: #dcfce7;
  border-color: #86efac;
  color: #15803d;
}

@media (min-width: 900px) {
  .dialogs-split-layout.has-drawer {
    grid-template-columns: minmax(320px, 1.15fr) minmax(360px, 1fr);
    align-items: start;
  }

  .dialogs-split-layout.has-drawer .dialog-grid {
    align-self: start;
  }

  .desktop-split-drawer {
    position: sticky;
    top: 16px;
    min-height: 420px;
    max-height: calc(100vh - 140px);
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
  }
}

@media (max-width: 900px) {
  .dialogs-split-layout.has-drawer {
    grid-template-columns: minmax(0, 1fr);
  }

  .desktop-split-drawer {
    display: none;
  }

  .mobile-inline-drawer {
    display: flex;
    grid-column: 1 / -1;
    max-height: 460px;
  }
}

@media (max-width: 640px) {
  .grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>