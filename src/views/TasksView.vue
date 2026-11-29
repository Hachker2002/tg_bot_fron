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
                <label
                    v-for="item in filteredTargets"
                    :key="item.id"
                    class="target-option"
                    :class="{
                      checked: isTargetSelected(item.id),
                      disabled: !isTargetSelected(item.id) && isLimitReached,
                    }"
                >
                  <input
                      type="checkbox"
                      :checked="isTargetSelected(item.id)"
                      :disabled="!isTargetSelected(item.id) && isLimitReached"
                      @change="toggleTarget(item)"
                  />
                  <span class="target-kind">{{ kindLabel(item.kind) }}</span>
                  <span class="target-title">{{ item.title || item.id }}</span>
                  <code class="target-id">{{ item.id }}</code>
                </label>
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

interface TargetItem {
  id: string;
  kind?: TargetKind;
  title?: string;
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

// API dan kelgan minimal va maksimal sekundlar (masalan: 7200s va 86400s)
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

// Sekundni aniq minutga o'tkazish
const minIntervalMin = computed(() => Math.max(1, Math.round(minIntervalSec.value / 60)));
const maxIntervalMin = computed(() => Math.max(minIntervalMin.value, Math.round(maxIntervalSec.value / 60)));

const intervalMin = ref<number>(minIntervalMin.value);
const intervalError = ref("");
const imageLimitError = ref("");

const sourceBoxRef = ref<HTMLElement | null>(null);
const comboInputEl = ref<HTMLInputElement | null>(null);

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

const showTargetPicker = ref(false);
const loadingTargets = ref(false);
const targetError = ref("");
const targetItems = ref<TargetItem[]>([]);
const selectedTargets = ref<TargetItem[]>([]);

const filteredTargets = computed(() => {
  const q = groupId.value.trim().toLowerCase();
  if (!q) return targetItems.value;
  return targetItems.value.filter((item) => {
    const idMatch = item.id.toLowerCase().includes(q);
    const titleMatch = (item.title || "").toLowerCase().includes(q);
    const kindMatch = `${item.kind || ""} ${kindLabel(item.kind || "user")}`.toLowerCase().includes(q);
    return idMatch || titleMatch || kindMatch;
  });
});

const imagePreviews = ref<ImagePreviewItem[]>([]);
const submitting = ref(false);
const errorMsg = ref("");

let browseDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let latestRequestId = 0;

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
    // /api/auth/me xato bersa, browse javobidan tarif olinadi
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
    targetError.value = `Manzil limiti oshdi! Tarif bo'yicha eng ko'pi ${limit} ta belgilash mumkin.`;
    return;
  }

  targetError.value = "";
  selectedTargets.value.push({
    id: item.id,
    kind: item.kind,
    title: item.title,
  });
  enforceSelectionLimit();
}

function removeTarget(id: string) {
  selectedTargets.value = selectedTargets.value.filter((t) => t.id !== id);
  targetError.value = "";
}

function clearSelectedTargets() {
  selectedTargets.value = [];
  targetError.value = "";
}

function extractRawList(res: any): any[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.dialogs)) return res.dialogs;
  if (Array.isArray(res.chats)) return res.chats;
  if (Array.isArray(res.targets)) return res.targets;
  return [];
}

async function loadTelegramMappedTargets(peer: string): Promise<TargetItem[] | null> {
  if (typeof getTelegramDialogsApi === "function") {
    try {
      const tgRes = await getTelegramDialogsApi();
      applyTariffFromPayload(tgRes);
      const rawDialogs = extractRawList(tgRes);
      return rawDialogs
          .map(mapTelegramDialogToTarget)
          .filter((t) => Boolean(t.id));
    } catch {
      return null;
    }
  }

  const browseRes = await apiRequest<BrowseApiResponse>("/api/broadcast/browse", {
    method: "POST",
    body: JSON.stringify({ sourcePeer: peer, query: peer }),
  });

  applyTariffFromPayload(browseRes);

  if (browseRes?.telegramConnected === false || browseRes?.errorMessage) {
    throw new Error(browseRes?.errorMessage || "Telegram sessiya ulanmagan.");
  }

  return extractRawList(browseRes)
      .map(mapTelegramDialogToTarget)
      .filter((t) => Boolean(t.id));
}

async function fetchTargets() {
  const peer = groupId.value.trim();
  const requestId = ++latestRequestId;

  showTargetPicker.value = true;
  targetError.value = "";
  loadingTargets.value = true;

  try {
    const mappedFromTg = await loadTelegramMappedTargets(peer);

    if (requestId !== latestRequestId) return;

    if (mappedFromTg !== null) {
      targetItems.value = mappedFromTg;
      return;
    }

    const browseRes = await apiRequest<BrowseApiResponse>("/api/broadcast/browse", {
      method: "POST",
      body: JSON.stringify({ sourcePeer: peer, query: peer }),
    });

    if (requestId !== latestRequestId) return;

    applyTariffFromPayload(browseRes);

    if (browseRes?.telegramConnected === false || browseRes?.errorMessage) {
      targetItems.value = [];
      targetError.value = browseRes?.errorMessage || "Telegram sessiya ulanmagan.";
      return;
    }

    targetItems.value = extractRawList(browseRes)
        .map(mapTelegramDialogToTarget)
        .filter((t) => Boolean(t.id));
  } catch (err) {
    if (requestId !== latestRequestId) return;
    targetItems.value = [];
    targetError.value =
        err instanceof Error
            ? err.message
            : "Telegram dialoglarini olishda xatolik yuz berdi";
  } finally {
    if (requestId === latestRequestId) {
      loadingTargets.value = false;
    }
  }
}

watch(groupId, () => {
  if (!showTargetPicker.value && !groupId.value.trim()) return;
  showTargetPicker.value = true;
  if (browseDebounceTimer) clearTimeout(browseDebounceTimer);
  browseDebounceTimer = setTimeout(() => {
    void fetchTargets();
  }, 150);
});

function onGroupInputFocus() {
  showTargetPicker.value = true;
  void fetchTargets();
}

function handleOutsideClick(event: MouseEvent) {
  const box = sourceBoxRef.value;
  if (!box) return;
  if (!box.contains(event.target as Node)) {
    showTargetPicker.value = false;
  }
}

function resolveImageUrl(path: string): string {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("blob:")) {
    return path;
  }
  const normalized = path.replace(/\\/g, "/").replace(/^\/+/, "");
  if (normalized.startsWith("uploads/")) {
    return `${API_BASE}/${normalized}`;
  }
  return `${API_BASE}/uploads/${normalized}`;
}

function getTaskImages(task: TaskItem): string[] {
  const list: string[] = [];
  if (Array.isArray(task.images)) {
    for (const p of task.images) if (p) list.push(resolveImageUrl(p));
  }
  if (Array.isArray(task.imagePaths)) {
    for (const p of task.imagePaths) if (p) list.push(resolveImageUrl(p));
  }
  if (task.imagePath) {
    list.push(resolveImageUrl(task.imagePath));
  }
  return Array.from(new Set(list));
}

async function fetchTasks() {
  loadingTasks.value = true;
  try {
    const res = await apiRequest<any>("/api/tasks");
    applyTariffFromPayload(res);
    const list = Array.isArray(res) ? res : res?.tasks || res?.data || [];
    tasks.value = list;
    if (tasks.value.length === 0) {
      showCreateForm.value = true;
      createdTaskId.value = null;
    }
  } catch {
    tasks.value = [];
    showCreateForm.value = true;
    createdTaskId.value = null;
  } finally {
    loadingTasks.value = false;
  }
}

function onSelectImages(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = input.files ? Array.from(input.files).filter((f) => f.type.startsWith("image/")) : [];
  if (!files.length) return;

  const limit = Math.max(1, maxImagesAllowed.value);
  const availableSlots = Math.max(0, limit - imagePreviews.value.length);

  if (files.length > availableSlots) {
    imageLimitError.value = `Rasm limiti oshdi! Tarif bo'yicha eng ko'pi ${limit} ta rasm yuklash mumkin.`;
  } else {
    imageLimitError.value = "";
  }

  const accepted = files.slice(0, availableSlots);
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
  if (imagePreviews.value.length <= maxImagesAllowed.value) {
    imageLimitError.value = "";
  }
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

  await fetchCurrentUserPlan();

  if (selectedTargets.value.length > maxSelectable.value) {
    enforceSelectionLimit();
    errorMsg.value = `Manzil limiti oshdi! Tarif bo'yicha eng ko'pi ${maxSelectable.value} ta manzil tanlash mumkin.`;
    return;
  }

  if (imagePreviews.value.length > maxImagesAllowed.value) {
    enforceImageLimit();
    errorMsg.value = `Rasm limiti oshdi! Tarif bo'yicha eng ko'pi ${maxImagesAllowed.value} ta rasm yuklash mumkin.`;
    return;
  }

  const finalTargets = selectedTargets.value.slice(0, maxSelectable.value);
  const finalImages = imagePreviews.value.slice(0, maxImagesAllowed.value);
  const effectiveSource = groupId.value.trim() || finalTargets[0]?.id || "";

  if (!effectiveSource || !message.value.trim()) {
    errorMsg.value = "Guruh/kanal/odam tanlang yoki kiriting va asosiy e'lon matnini yozing.";
    return;
  }

  if (!validateInterval()) {
    errorMsg.value = intervalError.value;
    return;
  }

  const intervalInSec = Math.round(Number(intervalMin.value) * 60);

  submitting.value = true;
  try {
    const formData = new FormData();
    if (title.value.trim()) formData.append("title", title.value.trim());
    formData.append("groupId", effectiveSource);
    formData.append("message", message.value);
    formData.append("intervalSec", String(intervalInSec));

    if (finalTargets.length > 0) {
      formData.append("targets", JSON.stringify(finalTargets));
    }

    for (const item of finalImages) {
      formData.append("images", item.file);
    }

    const createdRes = await apiRequest<any>("/api/tasks", {
      method: "POST",
      body: formData,
    });

    const newTask = createdRes?.task || createdRes?.data || createdRes;
    createdTaskId.value = newTask?._id || newTask?.id ? String(newTask._id || newTask.id) : null;

    title.value = "";
    groupId.value = "";
    message.value = "";
    intervalMin.value = minIntervalMin.value;
    intervalError.value = "";
    clearSelectedTargets();
    targetItems.value = [];
    showTargetPicker.value = false;
    clearImages();
    showCreateForm.value = false;
    await fetchTasks();
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lon yaratishda xatolik yuz berdi";
  } finally {
    submitting.value = false;
  }
}

async function onDeleteTask(id: string) {
  if (!id) return;
  deletingId.value = id;
  errorMsg.value = "";
  if (createdTaskId.value === id) {
    createdTaskId.value = null;
  }
  if (editingTaskId.value === id) {
    editingTaskId.value = null;
  }
  try {
    const token = localStorage.getItem("token");
    await apiRequest(`/api/tasks/${id}`, {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    await fetchTasks();
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lonni o'chirishda xatolik";
  } finally {
    deletingId.value = null;
  }
}

onMounted(async () => {
  await fetchCurrentUserPlan();
  validateInterval();
  await fetchTasks();
  document.addEventListener("click", handleOutsideClick);
});

onBeforeUnmount(() => {
  if (browseDebounceTimer) clearTimeout(browseDebounceTimer);
  document.removeEventListener("click", handleOutsideClick);
  clearImages();
});
</script>


<style scoped>
.tasks-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.page-head h2 {
  margin: 0;
  font-size: 22px;
  color: #0f172a;
}

.sub {
  margin: 4px 0 0;
  color: #64748b;
  font-size: 14px;
}

.card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 20px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
}

.card h3 {
  margin: 0;
  font-size: 15px;
  color: #0f172a;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 768px) {
  .grid-2 {
    grid-template-columns: 1fr;
  }
}

.field-col {
  min-width: 0;
}

.source-dropdown-wrap {
  position: relative;
}

label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
  color: #334155;
}

input[type="text"],
input[type="number"],
textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 14px;
  color: #0f172a;
  background: #ffffff;
  box-sizing: border-box;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

input[type="text"]:focus,
input[type="number"]:focus,
textarea:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

input[type="file"] {
  width: 100%;
  padding: 8px 10px;
  border: 1px dashed #cbd5e1;
  border-radius: 10px;
  font-size: 13px;
  background: #f8fafc;
  box-sizing: border-box;
}

.combo-input-box {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-height: 42px;
  max-height: 92px;
  overflow: auto;
  padding: 6px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #fff;
  box-sizing: border-box;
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
  border-radius: 999px;
  padding: 3px 9px;
  font-size: 12px;
  font-weight: 600;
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
  min-width: 140px;
  border: none !important;
  box-shadow: none !important;
  padding: 2px 4px !important;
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
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  padding: 14px;
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.12);
}

.target-picker-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f1f5f9;
}

.picker-meta {
  font-size: 12px;
  color: #64748b;
}

.picker-actions {
  display: flex;
  gap: 10px;
}

.link-btn,
.link-danger {
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.link-btn {
  color: #2563eb;
}

.link-danger {
  color: #dc2626;
}

.target-list {
  max-height: 220px;
  overflow-y: auto;
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.target-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #f1f5f9;
  cursor: pointer;
  margin-bottom: 0;
}

.target-option:hover {
  background: #f8fafc;
}

.target-option.checked {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.target-option.disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.target-kind {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #334155;
}

.target-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.target-id {
  font-size: 11px;
  color: #64748b;
}

.picker-empty,
.empty-card {
  padding: 20px;
  text-align: center;
  color: #64748b;
  font-size: 14px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
}

.field-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: #64748b;
}

.field-hint-error {
  margin: 6px 0 0;
  font-size: 12px;
}

.preview-section {
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  padding: 12px;
  background: #f8fafc;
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
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.preview-item img {
  width: 100%;
  height: 84px;
  object-fit: cover;
  display: block;
}

.remove-img-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: none;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  font-size: 12px;
  cursor: pointer;
}

.img-name {
  padding: 4px 6px;
  font-size: 11px;
  color: #475569;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.primary-btn {
  padding: 9px 16px;
  border-radius: 10px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
}

.primary-btn:hover:not(:disabled) {
  background: #1d4ed8;
}

.primary-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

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

.card-created-badge {
  align-self: flex-start;
  margin: 0;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: #dcfce7;
  color: #15803d;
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
  font-size: 17px;
  color: #0f172a;
}

.task-meta {
  margin: 4px 0 0;
  font-size: 13px;
  color: #64748b;
}

.task-targets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.target-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: #eff6ff;
  color: #1d4ed8;
  border: 1px solid #bfdbfe;
}

.task-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.status-badge {
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: #f1f5f9;
  color: #475569;
}

.status-badge.active {
  background: #dcfce7;
  color: #15803d;
}

.edit-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.edit-btn:hover {
  background: #dbeafe;
}

.danger-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #fecaca;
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

.edit-box {
  margin-top: 4px;
  padding: 14px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.edit-num {
  width: 110px !important;
  margin-left: 8px;
  display: inline-block;
}

.edit-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.edit-label {
  margin-bottom: 0;
  display: inline-flex;
  align-items: center;
}

.edit-actions {
  display: flex;
  gap: 8px;
}

.save-btn {
  padding: 7px 14px;
  border-radius: 8px;
  border: none;
  background: #16a34a;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.save-btn:hover:not(:disabled) {
  background: #15803d;
}

.cancel-btn {
  padding: 7px 14px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #fff;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.cancel-btn:hover:not(:disabled) {
  background: #f1f5f9;
}

.task-msg {
  margin: 0;
  font-size: 14px;
  color: #1e293b;
  white-space: pre-line;
  word-break: break-word;
}
.task-msg {
  margin: 0;
  font-size: 14px;
  color: #1e293b;
  white-space: pre-line;
  word-break: break-word;
  overflow-wrap: anywhere;
}
.task-thumbs {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 4px;
}

.task-thumbs img {
  width: 96px;
  height: 76px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  display: block;
}

.success {
  color: #15803d;
}

.error {
  color: #dc2626;
  font-size: 13px;
  font-weight: 500;
  margin: 0;
}
</style>