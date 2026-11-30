<template>
  <div class="tasks-page">
    <div class="page-head">
      <div>
        <h2>E'lonlar</h2>
        <p class="sub">Bir nechta rasm va matn bilan e'lonlar yarating va boshqaring</p>
      </div>

      <button
          v-if="tasks.length > 0"
          type="button"
          class="primary-btn"
          @click="toggleCreateForm"
      >
        {{ showCreateForm ? "Formani yopish" : "+ E'lon joylash" }}
      </button>
    </div>

    <div v-if="tasks.length === 0 || showCreateForm" class="card">
      <form class="form" @submit.prevent="onCreateAd">
        <div class="grid-2">
          <div class="field-col">
            <label>E'lon nomi (ixtiyoriy)</label>
            <input
                v-model.trim="title"
                type="text"
                placeholder="Masalan: Kechki aksiya e'loni"
            />
          </div>

          <div ref="sourceBoxRef" class="field-col source-dropdown-wrap">
            <label>Guruh / Kanal ID yoki @username</label>

            <div class="combo-input-box" @click="focusComboInput">
              <span
                  v-for="t in selectedTargets"
                  :key="t.id"
                  class="in-input-chip"
                  @click.stop
              >
                <span class="in-chip-text">{{ t.title || t.id }}</span>
                <button
                    type="button"
                    class="in-chip-remove"
                    aria-label="Olib tashlash"
                    @click.stop="removeTarget(t.id)"
                >
                  ✕
                </button>
              </span>

              <input
                  ref="comboInputEl"
                  v-model.trim="groupId"
                  type="text"
                  class="combo-text-input"
                  :required="selectedTargets.length === 0"
                  autocomplete="off"
                  :placeholder="selectedTargets.length === 0 ? 'Masalan: -1001234567890 yoki @kanal' : ''"
                  @focus="onGroupInputFocus"
              />
            </div>

            <div v-if="showTargetPicker" class="target-dropdown">
              <div class="target-picker-head">
                <div>
                  <h3>Manzillarni tanlash</h3>
                  <span class="picker-meta">
                    {{ planLabel }} · Tanlangan:
                    <b>{{ selectedTargets.length }}</b> / <b>{{ maxSelectable }}</b>
                  </span>
                </div>
                <div class="picker-actions">
                  <button
                      v-if="selectedTargets.length > 0"
                      type="button"
                      class="link-btn"
                      @click="clearSelectedTargets"
                  >
                    Tozalash
                  </button>
                  <button
                      type="button"
                      class="link-btn"
                      @click="showTargetPicker = false"
                  >
                    Yopish
                  </button>
                </div>
              </div>

              <p v-if="targetError" class="error">{{ targetError }}</p>

              <div v-else-if="loadingTargets" class="picker-empty">
                Telegram dialoglari (odam, guruh, kanal) yuklanmoqda...
              </div>

              <div v-else-if="filteredTargets.length === 0" class="picker-empty">
                <template v-if="groupId.trim()">
                  "{{ groupId }}" bo'yicha mos odam, guruh yoki kanal topilmadi.
                </template>
                <template v-else>
                  Telegram ro'yxati bo'sh. Telegram ulanganini va akkauntda guruh/kanal/chat borligini tekshiring.
                </template>
              </div>

              <div v-else class="target-list">
                <div
                    v-for="item in filteredTargets"
                    :key="item.id"
                    class="target-option"
                    :class="{
                      checked: isTargetSelected(item.id),
                      disabled: !isTargetSelected(item.id) && isLimitReached,
                      active: activeDialog?.id === item.id,
                    }"
                    @click="openDialogContents(item)"
                >
                  <input
                      type="checkbox"
                      :checked="isTargetSelected(item.id)"
                      :disabled="!isTargetSelected(item.id) && isLimitReached"
                      @click.stop
                      @change="toggleTarget(item)"
                  />
                  <span class="target-kind">{{ kindLabel(item.kind) }}</span>
                  <span class="target-title">{{ item.title || item.id }}</span>
                  <code class="target-id">{{ item.id }}</code>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="field-col">
          <label>Asosiy e'lon matni</label>
          <textarea
              v-model="message"
              rows="5"
              required
              placeholder="E'lon matnini kiriting..."
          ></textarea>
        </div>

        <div class="grid-2">
          <div class="field-col">
            <label>
              Yuborish oralig'i (daqiqa) — {{ minIntervalMin }} .. {{ maxIntervalMin }} daqiqa
            </label>
            <input
                v-model.number="intervalMin"
                type="number"
                :min="minIntervalMin"
                :max="maxIntervalMin"
                step="1"
                required
                @input="validateInterval"
                @blur="validateInterval"
            />
            <p v-if="intervalError" class="error field-hint-error">{{ intervalError }}</p>
            <p v-else class="field-hint">
              Tarif bo'yicha ruxsat etilgan oraliq: <b>{{ minIntervalMin }} daqiqa</b> dan <b>{{ maxIntervalMin }} daqiqa</b> gacha.
            </p>
          </div>

          <div class="field-col">
            <label>Rasmlar (maksimum {{ maxImagesAllowed }} ta)</label>
            <input
                type="file"
                accept="image/*"
                multiple
                @change="onSelectImages"
            />
            <p v-if="imageLimitError" class="error field-hint-error">{{ imageLimitError }}</p>
            <p v-else class="field-hint">
              Tarif bo'yicha ruxsat etilgan rasmlar: <b>{{ imagePreviews.length }} / {{ maxImagesAllowed }}</b> ta.
            </p>
          </div>
        </div>

        <div v-if="imagePreviews.length > 0" class="preview-section">
          <div class="preview-head">
            <span>Tanlangan rasmlar ({{ imagePreviews.length }} / {{ maxImagesAllowed }} ta)</span>
            <button type="button" class="link-danger" @click="clearImages">
              Barchasini tozalash
            </button>
          </div>

          <div class="preview-grid">
            <div v-for="(img, idx) in imagePreviews" :key="img.url" class="preview-item">
              <img :src="img.url" :alt="img.name" />
              <button
                  type="button"
                  class="remove-img-btn"
                  @click="removeImage(idx)"
                  aria-label="Rasmni o'chirish"
              >
                ✕
              </button>
              <div class="img-name" :title="img.name">{{ img.name }}</div>
            </div>
          </div>
        </div>

        <p v-if="errorMsg" class="error">{{ errorMsg }}</p>

        <div class="actions">
          <button type="submit" class="primary-btn" :disabled="submitting">
            {{ submitting ? "Saqlanmoqda..." : "E'lonni yaratish" }}
          </button>
        </div>
      </form>
    </div>

    <!-- Dialog ichidagi xabarlar, rasmlar, videolar va E'lonlar (Nusxa) bloki -->
    <div v-if="activeDialog || copiedAds.length > 0" class="dialog-ads-split">
      <div v-if="activeDialog" class="card dialog-detail-card">
        <div class="detail-head">
          <div>
            <button type="button" class="link-btn" @click="activeDialog = null">
              ← Yopish
            </button>
            <h4>{{ activeDialog.title || activeDialog.id }}</h4>
            <p class="task-meta">
              ID: {{ activeDialog.id }} · {{ kindLabel(activeDialog.kind) }}
            </p>
          </div>
        </div>

        <p v-if="dialogContentsError" class="error">{{ dialogContentsError }}</p>
        <div v-else-if="loadingDialogContents" class="picker-empty">
          Xabarlar, rasmlar va videolar yuklanmoqda...
        </div>

        <div v-else class="content-items-list">
          <div
              v-for="item in dialogContents"
              :key="item.id"
              class="content-row"
          >
            <div class="content-media-box">
              <template v-if="item.type === 'image' && item.mediaUrl">
                <img :src="item.mediaUrl" :alt="item.text || 'Rasm'" class="content-thumb" />
              </template>
              <template v-else-if="item.type === 'video' && item.mediaUrl">
                <video :src="item.mediaUrl" controls class="content-video" />
              </template>
              <template v-else>
                <span class="type-pill">
                  {{ item.type === "image" ? "RASM" : item.type === "video" ? "VIDEO" : "MATN" }}
                </span>
              </template>
            </div>

            <div class="content-body">
              <div class="content-text">{{ item.text }}</div>
              <div class="content-meta">
                {{ item.type === "image" ? "Rasm" : item.type === "video" ? "Video" : "Matn" }}
                · {{ item.dateLabel || "[SANA]" }}
              </div>
            </div>

            <button
                type="button"
                class="copy-btn"
                :class="{ copied: copiedItemId === item.id }"
                @click.stop="copyContentToAds(item)"
            >
              {{ copiedItemId === item.id ? "Nusxalandi" : "Nusxalash" }}
            </button>
          </div>
        </div>
      </div>

      <div v-if="copiedAds.length > 0" class="card copied-ads-card">
        <div class="detail-head">
          <h4>E'lonlar ({{ copiedAds.length }})</h4>
          <button type="button" class="link-danger" @click="clearCopiedAds">
            Tozalash
          </button>
        </div>

        <div class="content-items-list">
          <div
              v-for="ad in copiedAds"
              :key="ad.id"
              class="content-row"
          >
            <div class="content-media-box">
              <span class="type-pill">
                {{ ad.type === "image" ? "RASM" : ad.type === "video" ? "VIDEO" : "MATN" }}
              </span>
            </div>

            <div class="content-body">
              <div class="content-text">{{ ad.text }}</div>
              <div class="content-meta">
                {{ ad.sourceTitle }} dialogidan · {{ ad.copiedAt }}
              </div>
            </div>

            <div class="copied-badge-group">
              <span class="copy-state-pill">{{ ad.status }}</span>
              <button
                  type="button"
                  class="mini-use-btn"
                  @click="useCopiedAdInForm(ad)"
              >
                E'longa ol
              </button>
              <button
                  type="button"
                  class="mini-del-btn"
                  @click="removeCopiedAd(ad.id)"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div v-if="loadingTasks" class="empty-card">E'lonlar yuklanmoqda...</div>

    <div v-else-if="tasks.length > 0" class="tasks-list">
      <div
          v-for="task in tasks"
          :key="task._id || task.id"
          class="card task-card"
      >
        <p
            v-if="createdTaskId && String(task._id || task.id) === createdTaskId"
            class="success card-created-badge"
        >
          E'lon yaratildi!
        </p>

        <div class="task-top">
          <div>
            <h4>{{ task.title || "Nomsiz e'lon" }}</h4>
            <p class="task-meta">
              Oraliq: <b>{{ formatTaskIntervalMin(task.intervalSec) }} daqiqa</b> ·
              Qabul qiluvchilar: <b>{{ getTaskTargetLabels(task).length }} ta</b>
            </p>
            <div class="task-targets">
              <span
                  v-for="(targetLabel, idx) in getTaskTargetLabels(task)"
                  :key="targetLabel + idx"
                  class="target-chip"
              >
                {{ targetLabel }}
              </span>
            </div>
          </div>

          <div class="task-actions">
            <span class="status-badge" :class="{ active: task.isActive !== false }">
              {{ task.isActive !== false ? "Faol" : "To'xtagan" }}
            </span>
            <button
                type="button"
                class="edit-btn"
                @click="startEditTask(task)"
            >
              Tahrirlash
            </button>
            <button
                type="button"
                class="danger-btn"
                :disabled="deletingId === (task._id || task.id)"
                @click="onDeleteTask(String(task._id || task.id))"
            >
              {{ deletingId === (task._id || task.id) ? "O'chirilmoqda..." : "O'chirish" }}
            </button>
          </div>
        </div>

        <div v-if="editingTaskId === String(task._id || task.id)" class="edit-box">
          <input
              v-model.trim="editForm.title"
              type="text"
              class="edit-input"
              placeholder="E'lon sarlavhasi"
          />

          <textarea
              v-model="editForm.message"
              rows="4"
              class="edit-textarea"
              placeholder="E'lon matni"
          />

          <div class="edit-row">
            <label class="edit-label">
              Oraliq (daqiqa):
              <input
                  v-model.number="editForm.intervalMin"
                  type="number"
                  :min="minIntervalMin"
                  :max="maxIntervalMin"
                  class="edit-num"
              />
            </label>

            <div class="edit-actions">
              <button
                  type="button"
                  class="save-btn"
                  :disabled="savingEdit"
                  @click="saveEditTask(String(task._id || task.id))"
              >
                {{ savingEdit ? "Saqlanmoqda..." : "Saqlash" }}
              </button>
              <button
                  type="button"
                  class="cancel-btn"
                  :disabled="savingEdit"
                  @click="cancelEditTask"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>

        <p class="task-msg">{{ task.message }}</p>

        <div v-if="getTaskImages(task).length > 0" class="task-thumbs">
          <img
              v-for="(src, i) in getTaskImages(task)"
              :key="src + i"
              :src="src"
              alt="E'lon rasmi"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { apiRequest } from "../api/http";
import { getTelegramDialogsApi } from "../api/telegram";
import { getMeApi } from "../api/auth";

type TargetKind = "user" | "group" | "channel";
type MediaItemType = "text" | "image" | "video";

interface TargetItem {
  id: string;
  kind: TargetKind;
  title: string;
}

interface DialogContentItem {
  id: string;
  type: MediaItemType;
  text?: string;
  mediaUrl?: string;
  fileName?: string;
  caption?: string;
  dateLabel?: string;
  sourceTitle: string;
  sourceId: string;
}

interface CopiedAdItem extends DialogContentItem {
  copiedAt: string;
  status: "Nusxa" | "Tayyor";
  readyToSend?: boolean;
}

interface BrowseApiResponse {
  plan?: string;
  tariff?: string;
  rule?: any;
  tariffRule?: any;
  telegramConnected?: boolean;
  errorMessage?: string;
  maxSelectable?: number;
  maxTargets?: number;
  maxTargetsPerRun?: number;
  maxImages?: number;
  limit?: number;
  tariffLimit?: number;
  minIntervalSec?: number;
  maxIntervalSec?: number;
  minInterval?: number;
  maxInterval?: number;
  cooldownMs?: number;
  items?: any[];
  data?: any[];
  dialogs?: any[];
  chats?: any[];
  targets?: any[];
}

interface ImagePreviewItem {
  file: File;
  url: string;
  name: string;
}

interface TaskItem {
  _id?: string;
  id?: string;
  title?: string;
  groupId: string;
  targets?: Array<TargetItem | string>;
  message: string;
  intervalSec: number;
  isActive?: boolean;
  images?: string[];
  imagePaths?: string[];
  imagePath?: string;
}

const DEFAULT_MIN_INTERVAL_SEC = 60;
const DEFAULT_MAX_INTERVAL_SEC = 86400;
const DEFAULT_MAX_SELECTABLE = 1;
const DEFAULT_MAX_IMAGES = 1;
const COPIED_ADS_STORAGE_KEY = "tg_poster_copied_ads_v1";
const PENDING_AD_DRAFT_KEY = "tg_poster_pending_ad_draft_v1";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

function mapTelegramDialogToTarget(d: any): TargetItem {
  const rawType = String(d?.type || d?.kind || "").toLowerCase();
  const kind: TargetKind =
      rawType === "channel"
          ? "channel"
          : rawType === "group" || rawType === "supergroup" || rawType === "chat"
              ? "group"
              : "user";

  const id = String(d?.id ?? d?.chatId ?? d?.peerId ?? "");
  const title =
      d?.title ||
      [d?.firstName, d?.lastName].filter(Boolean).join(" ").trim() ||
      (d?.username ? `@${d.username}` : id);

  return { id, kind, title };
}

function formatTaskIntervalMin(intervalSec: number): number {
  const sec = Number(intervalSec) || 60;
  return Math.max(1, Math.round(sec / 60));
}

function getTaskTargetLabels(task: TaskItem): string[] {
  const labels: string[] = [];

  if (Array.isArray(task.targets) && task.targets.length > 0) {
    for (const t of task.targets) {
      if (typeof t === "string") {
        if (t.trim()) labels.push(t.trim());
      } else if (t && typeof t === "object") {
        const name = String(t.title || "").trim();
        const id = String(t.id || "").trim();
        if (name && id && name !== id) {
          labels.push(`${name} (${id})`);
        } else if (name || id) {
          labels.push(name || id);
        }
      }
    }
  }

  if (labels.length === 0 && task.groupId) {
    labels.push(String(task.groupId).trim());
  }

  return Array.from(new Set(labels));
}

function getTaskImages(task: TaskItem): string[] {
  const rawList: string[] = [];
  if (Array.isArray(task.images)) rawList.push(...task.images);
  if (Array.isArray(task.imagePaths)) rawList.push(...task.imagePaths);
  if (task.imagePath) rawList.push(task.imagePath);

  return Array.from(
      new Set(
          rawList
              .map((p) => String(p || "").trim())
              .filter(Boolean)
              .map((p) => {
                if (
                    p.startsWith("data:") ||
                    p.startsWith("blob:") ||
                    p.startsWith("http://") ||
                    p.startsWith("https://")
                ) {
                  return p;
                }
                const clean = p.replace(/\\/g, "/").replace(/^\/+/, "");
                return clean.startsWith("uploads/")
                    ? `${API_BASE}/${clean}`
                    : `${API_BASE}/uploads/${clean}`;
              })
      )
  );
}

const tasks = ref<TaskItem[]>([]);
const loadingTasks = ref(false);
const showCreateForm = ref(false);
const deletingId = ref<string | null>(null);
const createdTaskId = ref<string | null>(null);

const editingTaskId = ref<string | null>(null);
const savingEdit = ref(false);
const editForm = reactive({
  title: "",
  message: "",
  intervalMin: 1,
});

const title = ref("");
const groupId = ref("");
const message = ref("");

const currentPlanName = ref<string>("TARIF");
const apiLimit = ref<number | null>(null);
const apiMaxImages = ref<number | null>(null);
const apiMinIntervalSec = ref<number | null>(null);
const apiMaxIntervalSec = ref<number | null>(null);

const minIntervalSec = computed(() => {
  if (typeof apiMinIntervalSec.value === "number" && apiMinIntervalSec.value > 0) {
    return Math.floor(apiMinIntervalSec.value);
  }
  return DEFAULT_MIN_INTERVAL_SEC;
});

const maxIntervalSec = computed(() => {
  if (typeof apiMaxIntervalSec.value === "number" && apiMaxIntervalSec.value > 0) {
    return Math.max(minIntervalSec.value, Math.floor(apiMaxIntervalSec.value));
  }
  return Math.max(minIntervalSec.value, DEFAULT_MAX_INTERVAL_SEC);
});

const minIntervalMin = computed(() => Math.max(1, Math.round(minIntervalSec.value / 60)));
const maxIntervalMin = computed(() =>
    Math.max(minIntervalMin.value, Math.round(maxIntervalSec.value / 60))
);

const intervalMin = ref<number>(minIntervalMin.value);
const intervalError = ref("");
const imageLimitError = ref("");

const sourceBoxRef = ref<HTMLElement | null>(null);
const comboInputEl = ref<HTMLInputElement | null>(null);

const activeDialog = ref<TargetItem | null>(null);
const dialogContents = ref<DialogContentItem[]>([]);
const loadingDialogContents = ref(false);
const dialogContentsError = ref("");
const copiedItemId = ref<string | null>(null);
const copiedAds = ref<CopiedAdItem[]>([]);

const showTargetPicker = ref(false);
const loadingTargets = ref(false);
const targetError = ref("");
const targetItems = ref<TargetItem[]>([]);
const selectedTargets = ref<TargetItem[]>([]);
const imagePreviews = ref<ImagePreviewItem[]>([]);
const submitting = ref(false);
const errorMsg = ref("");

let browseDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let latestRequestId = 0;

function pickPositiveNumber(...values: unknown[]): number | null {
  for (const val of values) {
    const num = Number(val);
    if (typeof num === "number" && Number.isFinite(num) && num > 0) {
      return Math.floor(num);
    }
  }
  return null;
}

const maxSelectable = computed(() => {
  if (typeof apiLimit.value === "number" && apiLimit.value > 0) {
    return Math.floor(apiLimit.value);
  }
  return DEFAULT_MAX_SELECTABLE;
});

const maxImagesAllowed = computed(() => {
  if (typeof apiMaxImages.value === "number" && apiMaxImages.value > 0) {
    return Math.floor(apiMaxImages.value);
  }
  return DEFAULT_MAX_IMAGES;
});

const isLimitReached = computed(() => selectedTargets.value.length >= maxSelectable.value);
const planLabel = computed(() => `${currentPlanName.value.toUpperCase()} (max ${maxSelectable.value})`);

const filteredTargets = computed(() => {
  const q = groupId.value.trim().toLowerCase();
  if (!q) return targetItems.value;
  return targetItems.value.filter((item) => {
    const idMatch = item.id.toLowerCase().includes(q);
    const titleMatch = (item.title || "").toLowerCase().includes(q);
    const kindMatch = `${item.kind || ""} ${kindLabel(item.kind || "user")}`
        .toLowerCase()
        .includes(q);
    return idMatch || titleMatch || kindMatch;
  });
});

function validateInterval(): boolean {
  const raw = Number(intervalMin.value);
  const minVal = minIntervalMin.value;
  const maxVal = maxIntervalMin.value;

  if (!Number.isFinite(raw)) {
    intervalError.value = `Oraliq noto'g'ri: ${minVal} .. ${maxVal} daqiqa oralig'ida kiriting.`;
    return false;
  }

  if (raw > maxVal) {
    intervalError.value = `Oraliq oshdi! Tarif bo'yicha eng ko'pi ${maxVal} daqiqa mumkin.`;
    return false;
  }

  if (raw < minVal) {
    intervalError.value = `Oraliq kam! Tarif bo'yicha eng kami ${minVal} daqiqa bo'lishi kerak.`;
    return false;
  }

  intervalError.value = "";
  return true;
}

function applyTariffFromPayload(rawRes: any) {
  if (!rawRes || typeof rawRes !== "object") return;

  const container =
      rawRes?.user ||
      rawRes?.data?.user ||
      rawRes?.data ||
      rawRes;

  const rule =
      container?.tariffRule ||
      container?.rule ||
      rawRes?.tariffRule ||
      rawRes?.rule ||
      {};

  const planStr =
      container?.plan ||
      container?.tariff ||
      rawRes?.plan ||
      rawRes?.tariff ||
      rule?.name ||
      rule?.plan;

  if (typeof planStr === "string" && planStr.trim()) {
    currentPlanName.value = planStr.trim();
  }

  const parsedTargetsLimit = pickPositiveNumber(
      rule?.maxSelectable,
      rule?.maxTargets,
      rule?.maxTargetsPerRun,
      container?.maxSelectable,
      container?.maxTargets,
      container?.maxTargetsPerRun,
      container?.limit,
      container?.tariffLimit,
      rawRes?.maxSelectable,
      rawRes?.maxTargets,
      rawRes?.maxTargetsPerRun,
      rawRes?.limit,
      rawRes?.tariffLimit
  );
  if (parsedTargetsLimit !== null) {
    apiLimit.value = parsedTargetsLimit;
  }

  const parsedImagesLimit = pickPositiveNumber(
      rule?.maxImages,
      container?.maxImages,
      rawRes?.maxImages
  );
  if (parsedImagesLimit !== null) {
    apiMaxImages.value = parsedImagesLimit;
  }

  const cooldownMsVal = pickPositiveNumber(
      rule?.cooldownMs,
      container?.cooldownMs,
      rawRes?.cooldownMs
  );
  const cooldownSecFromMs = cooldownMsVal !== null ? Math.ceil(cooldownMsVal / 1000) : null;

  const parsedMinSec = pickPositiveNumber(
      rule?.minIntervalSec,
      rule?.minInterval,
      cooldownSecFromMs,
      container?.minIntervalSec,
      container?.minInterval,
      rawRes?.minIntervalSec,
      rawRes?.minInterval
  );
  if (parsedMinSec !== null) {
    apiMinIntervalSec.value = parsedMinSec;
  }

  const parsedMaxSec = pickPositiveNumber(
      rule?.maxIntervalSec,
      rule?.maxInterval,
      container?.maxIntervalSec,
      container?.maxInterval,
      rawRes?.maxIntervalSec,
      rawRes?.maxInterval
  );
  if (parsedMaxSec !== null) {
    apiMaxIntervalSec.value = parsedMaxSec;
  }

  if (Number(intervalMin.value) < minIntervalMin.value) {
    intervalMin.value = minIntervalMin.value;
  }

  enforceSelectionLimit();
  enforceImageLimit();
  validateInterval();
}

async function fetchCurrentUserPlan() {
  try {
    const me = await getMeApi();
    applyTariffFromPayload(me);
  } catch {
    // ignore
  }
}

function toggleCreateForm() {
  showCreateForm.value = !showCreateForm.value;
  createdTaskId.value = null;
  editingTaskId.value = null;
  errorMsg.value = "";
  imageLimitError.value = "";
}

function startEditTask(task: TaskItem) {
  errorMsg.value = "";
  editingTaskId.value = String(task._id || task.id);
  editForm.title = String(task.title || "");
  editForm.message = String(task.message || "");
  editForm.intervalMin = Math.max(
      minIntervalMin.value,
      Math.min(maxIntervalMin.value, formatTaskIntervalMin(task.intervalSec))
  );
}

function cancelEditTask() {
  editingTaskId.value = null;
}

async function saveEditTask(taskId: string) {
  if (!editForm.message.trim()) {
    errorMsg.value = "E'lon matni bo'sh bo'lmasligi kerak.";
    return;
  }

  const editVal = Number(editForm.intervalMin);
  if (!Number.isFinite(editVal) || editVal < minIntervalMin.value) {
    errorMsg.value = `Oraliq kam! Tarif bo'yicha eng kami ${minIntervalMin.value} daqiqa.`;
    return;
  }
  if (editVal > maxIntervalMin.value) {
    errorMsg.value = `Oraliq oshdi! Tarif bo'yicha eng ko'pi ${maxIntervalMin.value} daqiqa.`;
    return;
  }

  savingEdit.value = true;
  errorMsg.value = "";
  try {
    const intervalInSec = Math.round(editVal * 60);

    const res = await apiRequest<{ task?: TaskItem }>(`/api/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({
        title: editForm.title.trim(),
        message: editForm.message,
        intervalSec: intervalInSec,
      }),
    });

    const idx = tasks.value.findIndex((t) => String(t._id || t.id) === taskId);
    if (idx !== -1 && res?.task) {
      tasks.value[idx] = res.task;
    } else if (idx !== -1) {
      tasks.value[idx] = {
        ...tasks.value[idx],
        title: editForm.title.trim(),
        message: editForm.message,
        intervalSec: intervalInSec,
      };
    }

    editingTaskId.value = null;
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lonni tahrirlashda xatolik yuz berdi";
  } finally {
    savingEdit.value = false;
  }
}

function enforceSelectionLimit() {
  const limit = Math.max(1, maxSelectable.value);

  const unique: TargetItem[] = [];
  const seen = new Set<string>();
  for (const item of selectedTargets.value) {
    if (!item?.id || seen.has(item.id)) continue;
    seen.add(item.id);
    unique.push(item);
  }

  if (unique.length > limit) {
    targetError.value = `Manzil limiti oshdi! Tarif bo'yicha eng ko'pi ${limit} ta tanlash mumkin.`;
  }

  selectedTargets.value = unique.slice(0, limit);
}

function enforceImageLimit() {
  const limit = Math.max(1, maxImagesAllowed.value);
  if (imagePreviews.value.length <= limit) return;

  const extra = imagePreviews.value.slice(limit);
  for (const item of extra) {
    URL.revokeObjectURL(item.url);
  }
  imagePreviews.value = imagePreviews.value.slice(0, limit);
  imageLimitError.value = `Rasm limiti oshdi! Tarif bo'yicha eng ko'pi ${limit} ta rasm mumkin.`;
}

watch(maxSelectable, () => {
  enforceSelectionLimit();
});

watch(maxImagesAllowed, () => {
  enforceImageLimit();
});

watch([minIntervalMin, maxIntervalMin], () => {
  if (Number(intervalMin.value) < minIntervalMin.value) {
    intervalMin.value = minIntervalMin.value;
  }
  validateInterval();
});

function focusComboInput() {
  comboInputEl.value?.focus();
}

function kindLabel(kind?: TargetKind): string {
  if (kind === "channel") return "Kanal";
  if (kind === "group") return "Guruh";
  return "Odam";
}

function isTargetSelected(id: string): boolean {
  return selectedTargets.value.some((item) => item.id === id);
}

function toggleTarget(item: TargetItem) {
  if (!item?.id) return;

  enforceSelectionLimit();

  const existsIndex = selectedTargets.value.findIndex((t) => t.id === item.id);
  if (existsIndex >= 0) {
    selectedTargets.value.splice(existsIndex, 1);
    targetError.value = "";
    return;
  }

  const limit = maxSelectable.value;
  if (selectedTargets.value.length >= limit) {
    targetError.value = `Tarif bo'yicha eng ko'pi ${limit} ta manzil tanlash mumkin.`;
    return;
  }

  selectedTargets.value.push({
    id: item.id,
    kind: item.kind || "user",
    title: item.title || item.id,
  });
  targetError.value = "";
}

function removeTarget(id: string) {
  selectedTargets.value = selectedTargets.value.filter((t) => t.id !== id);
  targetError.value = "";
}

function clearSelectedTargets() {
  selectedTargets.value = [];
  targetError.value = "";
}

async function dataUrlOrUrlToFile(
    mediaUrl: string,
    fileName = "photo.jpg"
): Promise<File | null> {
  try {
    if (!mediaUrl) return null;
    const res = await fetch(mediaUrl);
    const blob = await res.blob();
    const mime = blob.type || "image/jpeg";
    const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : "jpg";
    const finalName = /\.[a-z0-9]+$/i.test(fileName) ? fileName : `${fileName}.${ext}`;
    return new File([blob], finalName, { type: mime });
  } catch {
    return null;
  }
}

async function useCopiedAdInForm(ad: CopiedAdItem) {
  showCreateForm.value = true;
  errorMsg.value = "";
  imageLimitError.value = "";

  const cleanText =
      ad.text && !String(ad.text).startsWith("data:image/")
          ? String(ad.text).trim()
          : "";

  title.value = `${ad.sourceTitle} — ${
      ad.type === "image" ? "Rasm" : ad.type === "video" ? "Video" : "Matn"
  }`;
  message.value = cleanText;

  if (ad.sourceId && selectedTargets.value.length === 0 && !groupId.value) {
    groupId.value = String(ad.sourceId);
  }

  if (ad.type === "image" && ad.mediaUrl) {
    const file = await dataUrlOrUrlToFile(
        ad.mediaUrl,
        ad.fileName || "telegram-photo.jpg"
    );
    if (file) {
      for (const old of imagePreviews.value) {
        URL.revokeObjectURL(old.url);
      }
      const url = URL.createObjectURL(file);
      const limit = Math.max(1, maxImagesAllowed.value);
      imagePreviews.value = [{ file, url, name: file.name }].slice(0, limit);
    }
  }
}

function loadCopiedAdsFromStorage() {
  try {
    const raw = localStorage.getItem(COPIED_ADS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      copiedAds.value = parsed;
    }
  } catch {
    copiedAds.value = [];
  }
}

function saveCopiedAdsToStorage() {
  try {
    localStorage.setItem(COPIED_ADS_STORAGE_KEY, JSON.stringify(copiedAds.value));
  } catch {
    // ignore storage quota errors
  }
}

function applyPendingAdDraftFromStorage() {
  try {
    const raw = localStorage.getItem(PENDING_AD_DRAFT_KEY);
    if (!raw) return;
    const draft = JSON.parse(raw);
    if (!draft?.readyToSend) return;

    showCreateForm.value = true;
    if (draft.title) title.value = String(draft.title);
    if (draft.message && !String(draft.message).startsWith("data:image/")) {
      message.value = String(draft.message);
    }
    if (draft.sourceId && !groupId.value) {
      groupId.value = String(draft.sourceId);
    }

    localStorage.removeItem(PENDING_AD_DRAFT_KEY);
  } catch {
    // ignore
  }
}

function removeCopiedAd(id: string) {
  copiedAds.value = copiedAds.value.filter((item) => item.id !== id);
  saveCopiedAdsToStorage();
}

function clearCopiedAds() {
  copiedAds.value = [];
  saveCopiedAdsToStorage();
}

function copyContentToAds(item: DialogContentItem) {
  const cleanText =
      item.text && !String(item.text).startsWith("data:image/")
          ? String(item.text).trim()
          : "";

  const newAd: CopiedAdItem = {
    ...item,
    text: cleanText,
    copiedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    status: "Nusxa",
  };
  copiedAds.value = [newAd, ...copiedAds.value.filter((a) => a.id !== item.id)];
  saveCopiedAdsToStorage();
  copiedItemId.value = item.id;
  setTimeout(() => {
    if (copiedItemId.value === item.id) {
      copiedItemId.value = null;
    }
  }, 1500);
}

async function openDialogContents(item: TargetItem) {
  activeDialog.value = item;
  loadingDialogContents.value = true;
  dialogContentsError.value = "";
  dialogContents.value = [];

  try {
    const res = await apiRequest<any>(
        `/api/telegram/dialogs/${encodeURIComponent(item.id)}/messages`
    );
    const list = Array.isArray(res?.messages) ? res.messages : Array.isArray(res) ? res : [];
    dialogContents.value = list.map((m: any, idx: number) => ({
      id: String(m?.id ?? idx),
      type: m?.type === "image" || m?.type === "video" ? m.type : "text",
      text: String(m?.text ?? m?.message ?? ""),
      mediaUrl: m?.mediaUrl ? String(m.mediaUrl) : undefined,
      fileName: m?.fileName ? String(m.fileName) : undefined,
      dateLabel: m?.time ? String(m.time) : "[SANA]",
      sourceTitle: item.title || item.id,
      sourceId: item.id,
    }));
  } catch (err) {
    dialogContentsError.value =
        err instanceof Error ? err.message : "Xabarlarni yuklashda xatolik";
  } finally {
    loadingDialogContents.value = false;
  }
}

function onGroupInputFocus() {
  showTargetPicker.value = true;
  void loadBrowseTargets(groupId.value);
}

async function loadBrowseTargets(searchText = "") {
  const requestId = ++latestRequestId;
  loadingTargets.value = true;
  targetError.value = "";

  try {
    const query = searchText.trim();
    const qs = query ? `?q=${encodeURIComponent(query)}` : "";

    let rawItems: any[] = [];
    let browseErrorMessage = "";

    try {
      const res = await apiRequest<BrowseApiResponse>(`/api/broadcast/browse${qs}`);
      if (requestId !== latestRequestId) return;

      applyTariffFromPayload(res);
      browseErrorMessage = res?.errorMessage ? String(res.errorMessage) : "";

      rawItems = Array.isArray(res?.items)
          ? res.items
          : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res?.dialogs)
                  ? res.dialogs
                  : Array.isArray(res?.chats)
                      ? res.chats
                      : Array.isArray(res?.targets)
                          ? res.targets
                          : [];
    } catch {
      // /api/broadcast/browse mavjud bo'lmasa yoki 404 bo'lsa, dialoglardan olamiz
    }

    if (rawItems.length === 0) {
      const tgRes = await getTelegramDialogsApi();
      if (requestId !== latestRequestId) return;

      const tgList = Array.isArray(tgRes)
          ? tgRes
          : Array.isArray(tgRes?.dialogs)
              ? tgRes.dialogs
              : [];
      rawItems = tgList.map(mapTelegramDialogToTarget);
    }

    const mapped: TargetItem[] = rawItems
        .map((it: any): TargetItem | null => {
          const id = String(it?.id ?? it?.chatId ?? it?.peerId ?? it?.username ?? "").trim();
          if (!id) return null;

          const rawKind = String(it?.kind || it?.type || "").toLowerCase();
          const kind: TargetKind =
              rawKind === "channel"
                  ? "channel"
                  : rawKind === "group" || rawKind === "supergroup" || rawKind === "chat"
                      ? "group"
                      : "user";

          const titleText = String(
              it?.title ||
              it?.name ||
              [it?.firstName, it?.lastName].filter(Boolean).join(" ").trim() ||
              (it?.username ? `@${it.username}` : id)
          ).trim();

          return { id, kind, title: titleText };
        })
        .filter((x): x is TargetItem => x !== null);

    targetItems.value = mapped;

    if (browseErrorMessage && mapped.length === 0) {
      targetError.value = browseErrorMessage;
    }
  } catch (err) {
    if (requestId !== latestRequestId) return;
    targetError.value =
        err instanceof Error ? err.message : "Manzillarni yuklashda xatolik";
  } finally {
    if (requestId === latestRequestId) {
      loadingTargets.value = false;
    }
  }
}

watch(groupId, (val) => {
  if (!showTargetPicker.value) return;
  if (browseDebounceTimer) clearTimeout(browseDebounceTimer);
  browseDebounceTimer = setTimeout(() => {
    void loadBrowseTargets(val);
  }, 250);
});

function onSelectImages(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  imageLimitError.value = "";

  if (files.length === 0) return;

  const limit = Math.max(1, maxImagesAllowed.value);
  const remaining = limit - imagePreviews.value.length;

  if (remaining <= 0) {
    imageLimitError.value = `Rasm limiti oshdi! Tarif bo'yicha eng ko'pi ${limit} ta rasm mumkin.`;
    input.value = "";
    return;
  }

  const accepted = files.slice(0, remaining);
  if (files.length > remaining) {
    imageLimitError.value = `Tarif bo'yicha eng ko'pi ${limit} ta rasm mumkin. Ortib qolgan ${files.length - remaining} ta rasm olinmadi.`;
  }

  for (const file of accepted) {
    imagePreviews.value.push({
      file,
      url: URL.createObjectURL(file),
      name: file.name,
    });
  }

  input.value = "";
}

function removeImage(index: number) {
  const target = imagePreviews.value[index];
  if (target) {
    URL.revokeObjectURL(target.url);
  }
  imagePreviews.value.splice(index, 1);
  imageLimitError.value = "";
}

function clearImages() {
  for (const item of imagePreviews.value) {
    URL.revokeObjectURL(item.url);
  }
  imagePreviews.value = [];
  imageLimitError.value = "";
}

async function fetchTasks() {
  loadingTasks.value = true;
  try {
    const res = await apiRequest<{ tasks?: TaskItem[] } | TaskItem[]>("/api/tasks");
    if (Array.isArray(res)) {
      tasks.value = res;
    } else {
      tasks.value = Array.isArray(res?.tasks) ? res.tasks : [];
    }
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lonlarni yuklashda xatolik";
  } finally {
    loadingTasks.value = false;
  }
}

async function onCreateAd() {
  errorMsg.value = "";
  imageLimitError.value = "";
  enforceSelectionLimit();
  enforceImageLimit();

  if (!validateInterval()) {
    errorMsg.value = intervalError.value;
    return;
  }

  if (imagePreviews.value.length > maxImagesAllowed.value) {
    const msg = `Rasm limiti oshdi! Tarif bo'yicha eng ko'pi ${maxImagesAllowed.value} ta rasm mumkin.`;
    imageLimitError.value = msg;
    errorMsg.value = msg;
    return;
  }

  const manualRaw = groupId.value.trim();
  const manualParts = manualRaw
      ? manualRaw
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const combinedTargets: TargetItem[] = [...selectedTargets.value];
  for (const part of manualParts) {
    if (!combinedTargets.some((t) => t.id === part)) {
      const kind: TargetKind = part.startsWith("@") ? "channel" : "group";
      combinedTargets.push({ id: part, kind, title: part });
    }
  }

  if (combinedTargets.length === 0) {
    errorMsg.value = "Kamida bitta guruh, kanal yoki foydalanuvchi kiriting yoki tanlang.";
    return;
  }

  if (combinedTargets.length > maxSelectable.value) {
    errorMsg.value = `Manzil limiti oshdi! Tarif bo'yicha eng ko'pi ${maxSelectable.value} ta manzil mumkin.`;
    return;
  }

  submitting.value = true;
  try {
    const intervalSec = Math.round(Number(intervalMin.value) * 60);
    const primaryGroupId = combinedTargets[0].id;

    let res: any;
    if (imagePreviews.value.length > 0) {
      const formData = new FormData();
      if (title.value) formData.append("title", title.value);
      formData.append("groupId", primaryGroupId);
      formData.append("targets", JSON.stringify(combinedTargets));
      formData.append("message", message.value);
      formData.append("intervalSec", String(intervalSec));
      for (const item of imagePreviews.value) {
        formData.append("images", item.file, item.name);
      }

      res = await apiRequest<any>("/api/tasks", {
        method: "POST",
        body: formData,
      });
    } else {
      res = await apiRequest<any>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({
          title: title.value || undefined,
          groupId: primaryGroupId,
          targets: combinedTargets,
          message: message.value,
          intervalSec,
        }),
      });
    }

    const created: TaskItem | undefined = res?.task || (res?._id || res?.id ? res : undefined);
    if (created) {
      tasks.value = [created, ...tasks.value];
      createdTaskId.value = String(created._id || created.id || "");
    } else {
      await fetchTasks();
    }

    title.value = "";
    groupId.value = "";
    message.value = "";
    selectedTargets.value = [];
    clearImages();
    showCreateForm.value = false;
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lon yaratishda xatolik yuz berdi";
  } finally {
    submitting.value = false;
  }
}

async function onDeleteTask(taskId: string) {
  deletingId.value = taskId;
  errorMsg.value = "";
  try {
    await apiRequest(`/api/tasks/${taskId}`, { method: "DELETE" });
    tasks.value = tasks.value.filter((t) => String(t._id || t.id) !== taskId);
    if (createdTaskId.value === taskId) {
      createdTaskId.value = null;
    }
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "O'chirishda xatolik yuz berdi";
  } finally {
    deletingId.value = null;
  }
}

function handleClickOutside(event: MouseEvent) {
  const target = event.target as Node | null;
  if (sourceBoxRef.value && target && !sourceBoxRef.value.contains(target)) {
    showTargetPicker.value = false;
  }
}

onMounted(() => {
  loadCopiedAdsFromStorage();
  applyPendingAdDraftFromStorage();
  void fetchCurrentUserPlan();
  void fetchTasks();
  document.addEventListener("click", handleClickOutside);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleClickOutside);
  if (browseDebounceTimer) clearTimeout(browseDebounceTimer);
  for (const item of imagePreviews.value) {
    URL.revokeObjectURL(item.url);
  }
});
</script>
<style scoped>
.tasks-page,
.tasks-page * {
  box-sizing: border-box;
}

.tasks-page {
  max-width: 1120px;
  margin: 0 auto;
  padding: 20px 16px 56px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.page-head h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: #111827;
}

.sub {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: #6b7280;
}

.card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 20px;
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

.field-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

label {
  font-size: 14px;
  font-weight: 500;
  color: #374151;
}

input[type="text"],
input[type="number"],
input[type="file"],
textarea {
  width: 100%;
  min-width: 0;
  padding: 10px 13px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #ffffff;
  font-size: 14px;
  color: #111827;
}

input:focus,
textarea:focus {
  outline: none;
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

textarea {
  resize: vertical;
}

.field-hint {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: #6b7280;
}

.field-hint-error {
  margin: 2px 0 0;
}

/* Combo input + dropdown */
.source-dropdown-wrap {
  position: relative;
}

.combo-input-box {
  min-height: 42px;
  padding: 6px 10px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #ffffff;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  cursor: text;
}

.combo-input-box:focus-within {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.in-input-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  border-radius: 7px;
  padding: 3px 8px;
  font-size: 12.5px;
  font-weight: 600;
}

.in-chip-text {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.in-chip-remove {
  border: none;
  background: transparent;
  color: #1d4ed8;
  cursor: pointer;
  padding: 0;
  font-size: 12px;
  line-height: 1;
}

.combo-text-input {
  flex: 1;
  min-width: 120px;
  border: none !important;
  box-shadow: none !important;
  padding: 4px 2px !important;
  font-size: 14px;
  background: transparent !important;
}

.target-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 30;
  background: #ffffff;
  border: 1px solid #d1d5db;
  border-radius: 12px;
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
  padding: 12px;
  max-height: 320px;
  overflow-y: auto;
}

.target-picker-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f3f4f6;
}

.target-picker-head h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: #111827;
}

.picker-meta {
  font-size: 12px;
  color: #6b7280;
}

.picker-actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.target-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 8px;
}

.target-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.12s ease;
}

.target-option:hover:not(.disabled) {
  background: #f9fafb;
}

.target-option.checked,
.target-option.active {
  background: #eff6ff;
}

.target-option.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.target-kind {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  background: #f3f4f6;
  color: #374151;
}

.target-title {
  flex: 1;
  font-weight: 600;
  color: #111827;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.target-id {
  font-size: 11.5px;
  color: #6b7280;
}

.picker-empty {
  padding: 18px 10px;
  text-align: center;
  font-size: 13px;
  color: #6b7280;
}

/* Rasmlar preview */
.preview-section {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 12px;
  background: #f9fafb;
}

.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 10px;
}

.preview-item {
  position: relative;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
  padding: 4px;
}

.preview-item img {
  width: 100%;
  height: 84px;
  object-fit: cover;
  border-radius: 6px;
  display: block;
}

.remove-img-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: none;
  background: rgba(17, 24, 39, 0.75);
  color: #ffffff;
  font-size: 11px;
  cursor: pointer;
}

.img-name {
  margin-top: 4px;
  font-size: 11px;
  color: #4b5563;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Dialog contents va nusxalangan e'lonlar */
.dialog-ads-split {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 16px;
}

.detail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.detail-head h4 {
  margin: 4px 0 0;
  font-size: 16px;
  font-weight: 700;
  color: #111827;
}

.content-items-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.content-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  background: #f9fafb;
}

.content-media-box {
  flex-shrink: 0;
}

.content-thumb,
.content-video {
  width: 64px;
  height: 64px;
  object-fit: cover;
  border-radius: 8px;
  display: block;
}

.type-pill {
  display: inline-block;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  background: #e0e7ff;
  color: #3730a3;
}

.content-body {
  flex: 1;
  min-width: 0;
}

.content-text {
  font-size: 13.5px;
  color: #111827;
  word-break: break-word;
}

.content-meta {
  margin-top: 4px;
  font-size: 11.5px;
  color: #6b7280;
}

.copied-badge-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.copy-state-pill {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  background: #dcfce7;
  color: #15803d;
}

.copy-btn,
.mini-use-btn {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #2563eb;
  background: #ffffff;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.copy-btn.copied {
  border-color: #16a34a;
  background: #dcfce7;
  color: #15803d;
}

.mini-del-btn {
  border: 1px solid #fca5a5;
  background: #fef2f2;
  color: #b91c1c;
  border-radius: 7px;
  padding: 4px 8px;
  font-size: 12px;
  cursor: pointer;
}

/* E'lonlar ro'yxati */
.tasks-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.task-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.task-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.task-top h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #111827;
}

.task-meta {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.task-targets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.target-chip {
  font-size: 12px;
  background: #f3f4f6;
  color: #1f2937;
  padding: 3px 9px;
  border-radius: 999px;
}

.task-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.status-badge {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f3f4f6;
  color: #4b5563;
}

.status-badge.active {
  background: #dcfce7;
  color: #15803d;
}

.task-msg {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
  color: #1f2937;
  white-space: pre-line;
}

.task-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.task-thumbs img {
  width: 78px;
  height: 78px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

/* Tahrirlash formasi */
.edit-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 10px;
}

.edit-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.edit-label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.edit-num {
  width: 90px !important;
}

.edit-actions {
  display: flex;
  gap: 8px;
}

/* Tugmalar va xabarlar */
.primary-btn {
  padding: 10px 18px;
  background: #2563eb;
  color: #ffffff;
  border: none;
  border-radius: 10px;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
}

.edit-btn {
  padding: 7px 12px;
  background: #f3f4f6;
  color: #1f2937;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.danger-btn {
  padding: 7px 12px;
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fca5a5;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.save-btn {
  padding: 7px 14px;
  background: #16a34a;
  color: #ffffff;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.cancel-btn {
  padding: 7px 12px;
  background: #ffffff;
  color: #374151;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.link-btn {
  border: none;
  background: transparent;
  color: #2563eb;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 4px;
}

.link-danger {
  border: none;
  background: transparent;
  color: #dc2626;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  padding: 2px 4px;
}

.empty-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 24px;
  text-align: center;
  color: #6b7280;
}

.error {
  color: #dc2626;
  font-size: 13px;
  margin: 0;
}

.success {
  color: #15803d;
  font-size: 13px;
  font-weight: 600;
  margin: 0;
}

.card-created-badge {
  background: #dcfce7;
  padding: 6px 10px;
  border-radius: 8px;
}

button:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (max-width: 720px) {
  .grid-2 {
    grid-template-columns: 1fr;
  }

  .content-row {
    flex-wrap: wrap;
  }
}
</style>