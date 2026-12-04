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
                  }"
                    @click="toggleTarget(item)"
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
                class="combo-input-box"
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

    <!-- Nusxalangan e'lonlar bloki (faqat nusxa olingan e'lonlar bo'lsa ko'rinadi) -->
    <div v-if="copiedAds.length > 0" class="dialog-ads-split">
      <div class="card copied-ads-card">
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
          :key="getTaskId(task)"
          class="card task-card"
      >
        <p
            v-if="createdTaskId && getTaskId(task) === createdTaskId"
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
            <span class="status-badge" :class="{ active: isTaskActive(task) }">
              {{ isTaskActive(task) ? "Faol" : "Pauzada" }}
            </span>

            <button
                type="button"
                class="pause-btn"
                :disabled="togglingId === getTaskId(task)"
                @click="onToggleTaskPause(task)"
            >
              {{
                togglingId === getTaskId(task)
                    ? "Yangilanmoqda..."
                    : isTaskActive(task)
                        ? "Pauza"
                        : "Davom ettirish"
              }}
            </button>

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
                :disabled="deletingId === getTaskId(task)"
                @click="onDeleteTask(getTaskId(task))"
            >
              {{ deletingId === getTaskId(task) ? "O'chirilmoqda..." : "O'chirish" }}
            </button>
          </div>
        </div>

        <div v-if="editingTaskId === getTaskId(task)" class="edit-box">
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
                  @click="saveEditTask(getTaskId(task))"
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
import { useAuthStore } from "../stores/auth";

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
  paused?: boolean;
  status?: string;
  images?: string[];
  imagePaths?: string[];
  imagePath?: string;
}

const DEFAULT_MIN_INTERVAL_SEC = 60;
const DEFAULT_MAX_INTERVAL_SEC = 86400;
const DEFAULT_MAX_SELECTABLE = 1;
const DEFAULT_MAX_IMAGES = 1;
const PLAN_EXPIRED_MESSAGE = "Tarif tugadi, boshqa sotvoling";
const COPIED_ADS_STORAGE_KEY = "tg_poster_copied_ads_v1";
const PENDING_AD_DRAFT_KEY = "tg_poster_pending_ad_draft_v1";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(/\/$/, "");

const auth = useAuthStore();

function getTaskId(task: TaskItem): string {
  return String(task?._id || task?.id || "");
}

function isTaskActive(task: TaskItem): boolean {
  const raw = task?.isActive as unknown;
  if (raw === false || raw === "false" || raw === 0) return false;
  if (task?.paused === true || String(task?.status || "").toLowerCase() === "paused") {
    return false;
  }
  return true;
}

function isCurrentUserPlanExpired(): boolean {
  const u = (auth.state?.user || {}) as Record<string, unknown>;
  const rawExpire =
      u.planExpiresAt ??
      u.expiresAt ??
      u.subscriptionExpiresAt ??
      u.plan_expires_at ??
      u.expires_at ??
      null;

  if (!rawExpire) return false;
  const time = new Date(String(rawExpire)).getTime();
  if (Number.isNaN(time)) return false;
  return time <= Date.now();
}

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

function normalizeMediaSrc(raw: unknown): string {
  const str = String(raw || "").trim();
  if (!str) return "";

  if (
      str.startsWith("data:") ||
      str.startsWith("blob:") ||
      str.startsWith("http://") ||
      str.startsWith("https://")
  ) {
    return str;
  }

  const normalizedSlash = str.replace(/\\/g, "/");
  const uploadsIdx = normalizedSlash.indexOf("uploads/");
  const clean =
      uploadsIdx >= 0
          ? normalizedSlash.slice(uploadsIdx)
          : normalizedSlash.replace(/^\/+/, "");

  return API_BASE ? `${API_BASE}/${clean}` : `/${clean}`;
}

function getTaskImages(task: TaskItem): string[] {
  const rawList: unknown[] = [];
  if (Array.isArray(task.images)) rawList.push(...task.images);
  if (Array.isArray(task.imagePaths)) rawList.push(...task.imagePaths);
  if (task.imagePath) rawList.push(task.imagePath);

  return Array.from(new Set(rawList.map(normalizeMediaSrc).filter(Boolean)));
}

const tasks = ref<TaskItem[]>([]);
const loadingTasks = ref(false);
const showCreateForm = ref(false);
const deletingId = ref<string | null>(null);
const togglingId = ref<string | null>(null);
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
const planLabel = computed(
    () => `${currentPlanName.value.toUpperCase()} (max ${maxSelectable.value})`
);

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
  editingTaskId.value = getTaskId(task);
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

    const idx = tasks.value.findIndex((t) => getTaskId(t) === taskId);
    if (idx !== -1 && res?.task) {
      tasks.value[idx] = { ...tasks.value[idx], ...res.task };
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

async function onToggleTaskPause(task: TaskItem) {
  const taskId = getTaskId(task);
  if (!taskId) return;

  const nextActive = !isTaskActive(task);
  if (nextActive && isCurrentUserPlanExpired()) {
    errorMsg.value = PLAN_EXPIRED_MESSAGE;
    return;
  }

  togglingId.value = taskId;
  errorMsg.value = "";

  try {
    const res = await apiRequest<{ task?: TaskItem }>(`/api/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: nextActive }),
    });

    const idx = tasks.value.findIndex((t) => getTaskId(t) === taskId);
    if (idx !== -1) {
      const updatedFromApi = res?.task;
      tasks.value[idx] = updatedFromApi
          ? {
            ...tasks.value[idx],
            ...updatedFromApi,
            isActive:
                typeof updatedFromApi.isActive === "boolean"
                    ? updatedFromApi.isActive
                    : nextActive,
          }
          : { ...tasks.value[idx], isActive: nextActive };
    }
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "Holatni o'zgartirishda xatolik yuz berdi";
  } finally {
    togglingId.value = null;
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

function removeCopiedAd(id: string) {
  copiedAds.value = copiedAds.value.filter((item) => item.id !== id);
  saveCopiedAdsToStorage();
}

function clearCopiedAds() {
  copiedAds.value = [];
  saveCopiedAdsToStorage();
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
async function fetchTelegramTargets(query = "") {
  const reqId = ++latestRequestId;
  loadingTargets.value = true;
  targetError.value = "";
  try {
    const trimmedQuery = query.trim();
    const res: any = await (getTelegramDialogsApi as any)(
        trimmedQuery ? { query: trimmedQuery, search: trimmedQuery } : {}
    );
    if (reqId !== latestRequestId) return;

    const rawList = Array.isArray(res)
        ? res
        : Array.isArray(res?.dialogs)
            ? res.dialogs
            : Array.isArray(res?.chats)
                ? res.chats
                : Array.isArray(res?.items)
                    ? res.items
                    : [];

    targetItems.value = rawList
        .map(mapTelegramDialogToTarget)
        .filter((t: TargetItem) => Boolean(t.id));
  } catch (err) {
    if (reqId !== latestRequestId) return;
    targetError.value =
        err instanceof Error ? err.message : "Telegram manzillarini yuklashda xatolik";
    targetItems.value = [];
  } finally {
    if (reqId === latestRequestId) {
      loadingTargets.value = false;
    }
  }
}

function onGroupInputFocus() {
  showTargetPicker.value = true;
  if (targetItems.value.length === 0 && !loadingTargets.value) {
    fetchTelegramTargets(groupId.value.trim());
  }
}

watch(groupId, (val) => {
  if (!showTargetPicker.value) return;
  if (browseDebounceTimer) clearTimeout(browseDebounceTimer);
  browseDebounceTimer = setTimeout(() => {
    fetchTelegramTargets(val.trim());
  }, 250);
});

function onSelectImages(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = Array.from(input.files || []);
  input.value = "";
  if (files.length === 0) return;

  imageLimitError.value = "";
  const limit = Math.max(1, maxImagesAllowed.value);
  const availableSlots = Math.max(0, limit - imagePreviews.value.length);

  if (availableSlots === 0) {
    imageLimitError.value = `Rasm limiti oshdi! Tarif bo'yicha eng ko'pi ${limit} ta rasm mumkin.`;
    return;
  }

  const accepted = files.slice(0, availableSlots);
  if (files.length > availableSlots) {
    imageLimitError.value = `Faqat ${availableSlots} ta rasm qo'shildi (tarif limiti: ${limit} ta).`;
  }

  for (const file of accepted) {
    imagePreviews.value.push({
      file,
      url: URL.createObjectURL(file),
      name: file.name,
    });
  }
}

function removeImage(idx: number) {
  const item = imagePreviews.value[idx];
  if (item) {
    URL.revokeObjectURL(item.url);
  }
  imagePreviews.value.splice(idx, 1);
  imageLimitError.value = "";
}

function clearImages() {
  for (const item of imagePreviews.value) {
    URL.revokeObjectURL(item.url);
  }
  imagePreviews.value = [];
  imageLimitError.value = "";
}

async function onCreateAd() {
  errorMsg.value = "";
  createdTaskId.value = null;

  if (isCurrentUserPlanExpired()) {
    errorMsg.value = PLAN_EXPIRED_MESSAGE;
    return;
  }

  if (!validateInterval()) {
    errorMsg.value = intervalError.value;
    return;
  }

  const resolvedGroupId =
      selectedTargets.value[0]?.id || groupId.value.trim();

  if (!resolvedGroupId || !message.value.trim()) {
    errorMsg.value = "Manzil (ID/@username) va e'lon matni majburiy.";
    return;
  }

  submitting.value = true;
  try {
    const formData = new FormData();
    if (title.value.trim()) {
      formData.append("title", title.value.trim());
    }
    formData.append("groupId", resolvedGroupId);
    formData.append("message", message.value);
    formData.append(
        "intervalSec",
        String(Math.round(Number(intervalMin.value) * 60))
    );

    if (selectedTargets.value.length > 0) {
      formData.append("targets", JSON.stringify(selectedTargets.value));
    }

    for (const img of imagePreviews.value) {
      if (img?.file instanceof File) {
        formData.append("images", img.file);
      }
    }

    const res = await apiRequest<{ task?: TaskItem }>("/api/tasks", {
      method: "POST",
      body: formData,
    });

    if (res?.task) {
      tasks.value.unshift(res.task);
      createdTaskId.value = getTaskId(res.task);
    }

    title.value = "";
    groupId.value = "";
    message.value = "";
    selectedTargets.value = [];
    clearImages();
    showCreateForm.value = false;
  } catch (err) {
    const rawErr = err instanceof Error ? err.message : "E'lon yaratishda xatolik";
    errorMsg.value = rawErr.toLowerCase().includes("tarif")
        ? PLAN_EXPIRED_MESSAGE
        : rawErr;
  } finally {
    submitting.value = false;
  }
}

async function onDeleteTask(taskId: string) {
  if (!taskId) return;
  deletingId.value = taskId;
  errorMsg.value = "";
  try {
    await apiRequest(`/api/tasks/${taskId}`, { method: "DELETE" });
    tasks.value = tasks.value.filter((t) => getTaskId(t) !== taskId);
    if (editingTaskId.value === taskId) {
      editingTaskId.value = null;
    }
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lonni o'chirishda xatolik yuz berdi";
  } finally {
    deletingId.value = null;
  }
}

async function loadTasks() {
  loadingTasks.value = true;
  errorMsg.value = "";
  try {
    const res = await apiRequest<{ tasks?: TaskItem[] }>("/api/tasks");
    tasks.value = Array.isArray(res?.tasks) ? res.tasks : [];
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lonlarni yuklashda xatolik yuz berdi";
  } finally {
    loadingTasks.value = false;
  }
}

function handleDocumentClick(e: MouseEvent) {
  const target = e.target as Node | null;
  if (sourceBoxRef.value && target && !sourceBoxRef.value.contains(target)) {
    showTargetPicker.value = false;
  }
}

onMounted(async () => {
  document.addEventListener("click", handleDocumentClick);
  loadCopiedAdsFromStorage();
  applyPendingAdDraftFromStorage();
  await fetchCurrentUserPlan();
  await loadTasks();
});

onBeforeUnmount(() => {
  document.removeEventListener("click", handleDocumentClick);
  if (browseDebounceTimer) clearTimeout(browseDebounceTimer);
  for (const item of imagePreviews.value) {
    URL.revokeObjectURL(item.url);
  }
});
</script>

<style scoped>
.tasks-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.page-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.page-head h2 {
  margin: 0;
  font-size: 22px;
}

.sub {
  margin: 4px 0 0;
  color: #6b7280;
  font-size: 14px;
}

.card,
.empty-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 16px;
}

.empty-card {
  text-align: center;
  color: #6b7280;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.field-col {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-col label {
  font-size: 13px;
  font-weight: 600;
  color: #374151;
}

.field-col input[type="text"],
.field-col input[type="number"],
.field-col textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  padding: 9px 12px;
  font-size: 14px;
  font-family: inherit;
}

.source-dropdown-wrap {
  position: relative;
}

.combo-input-box {
  min-height: 25px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  padding: 6px 10px;
  background: #fff;
  cursor: text;
}

.in-input-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 12px;
}

.in-chip-remove {
  border: none;
  background: transparent;
  color: inherit;
  cursor: pointer;
  padding: 0;
  font-size: 11px;
}

.combo-text-input {
  flex: 1;
  min-width: 140px;
  border: none !important;
  outline: none;
  padding: 2px 4px !important;
  font-size: 14px;
}

.target-dropdown {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  z-index: 25;
  background: #fff;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  box-shadow: 0 10px 25px rgba(0, 0, 0, 0.12);
  padding: 12px;
}

.target-picker-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 8px;
}

.target-picker-head h3 {
  margin: 0;
  font-size: 14px;
}

.picker-meta {
  font-size: 12px;
  color: #6b7280;
}

.picker-actions {
  display: flex;
  gap: 8px;
}

.link-btn {
  border: none;
  background: transparent;
  color: #2563eb;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.picker-empty {
  padding: 12px;
  font-size: 13px;
  color: #6b7280;
  text-align: center;
}

.target-list {
  max-height: 220px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.target-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
}

.target-option:hover {
  background: #f3f4f6;
}

.target-option.checked {
  background: #eff6ff;
}

.target-option.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.target-kind {
  font-size: 11px;
  font-weight: 700;
  background: #e5e7eb;
  color: #374151;
  padding: 2px 6px;
  border-radius: 6px;
}

.target-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.target-id {
  font-size: 11px;
  color: #6b7280;
}

.field-hint {
  margin: 0;
  font-size: 12px;
  color: #6b7280;
}

.field-hint-error {
  margin: 0;
  font-size: 12px;
}

.preview-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
  gap: 10px;
}

.preview-item {
  position: relative;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
  background: #f9fafb;
}

.preview-item img {
  width: 100%;
  height: 90px;
  object-fit: cover;
  display: block;
}

.remove-img-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: rgba(17, 24, 39, 0.75);
  color: #fff;
  font-size: 11px;
  cursor: pointer;
}

.img-name {
  padding: 4px 6px;
  font-size: 11px;
  color: #4b5563;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dialog-ads-split {
  display: flex;
  flex-direction: column;
}

.detail-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.detail-head h4 {
  margin: 0;
}

.content-items-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.content-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
}

.type-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 3px 6px;
  border-radius: 6px;
  background: #e5e7eb;
}

.content-body {
  flex: 1;
  min-width: 0;
}

.content-text {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.content-meta {
  font-size: 11px;
  color: #6b7280;
}

.copied-badge-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.copy-state-pill {
  font-size: 11px;
  background: #dcfce7;
  color: #166534;
  padding: 2px 7px;
  border-radius: 999px;
}

.mini-use-btn,
.mini-del-btn {
  border: 1px solid #d1d5db;
  background: #fff;
  border-radius: 6px;
  padding: 3px 8px;
  font-size: 12px;
  cursor: pointer;
}

.tasks-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.task-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card-created-badge {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

.task-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.task-top h4 {
  margin: 0;
  font-size: 17px;
}

.task-meta {
  margin: 4px 0 0;
  font-size: 13px;
  color: #4b5563;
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
  padding: 3px 8px;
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
  background: #fef3c7;
  color: #92400e;
}

.status-badge.active {
  background: #dcfce7;
  color: #166534;
}

.primary-btn,
.pause-btn,
.edit-btn,
.danger-btn,
.save-btn,
.cancel-btn {
  border-radius: 8px;
  padding: 7px 12px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
}

.primary-btn,
.save-btn {
  background: #2563eb;
  color: #fff;
}

.pause-btn {
  background: #fef3c7;
  border-color: #fcd34d;
  color: #92400e;
}

.edit-btn,
.cancel-btn {
  background: #f9fafb;
  border-color: #d1d5db;
  color: #111827;
}

.danger-btn {
  background: #fef2f2;
  border-color: #fecaca;
  color: #b91c1c;
}

.link-danger {
  border: none;
  background: transparent;
  color: #dc2626;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
}

.edit-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 10px;
  background: #f9fafb;
  border: 1px solid #e5e7eb;
}

.edit-input,
.edit-textarea,
.edit-num {
  border: 1px solid #d1d5db;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 14px;
  font-family: inherit;
  background: #fff;
}

.edit-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.edit-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.edit-num {
  width: 90px;
}

.edit-actions {
  display: flex;
  gap: 8px;
}

.task-msg {
  margin: 0;
  white-space: pre-wrap;
  font-size: 14px;
  color: #1f2937;
}

.task-thumbs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.task-thumbs img {
  width: 96px;
  height: 96px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.error {
  color: #dc2626;
  font-size: 13px;
  margin: 0;
}

.success {
  color: #15803d;
}

@media (max-width: 768px) {
  .grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>