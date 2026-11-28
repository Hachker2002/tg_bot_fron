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
          @click="showCreateForm = !showCreateForm"
      >
        {{ showCreateForm ? "Formani yopish" : "+ E'lon joylash" }}
      </button>
    </div>

    <div v-if="tasks.length === 0 || showCreateForm" class="card">
      <h3>Yangi e'lon yaratish</h3>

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
                <span>
                  {{ planLabel }} · Tanlangan:
                  <b>{{ selectedTargets.length }}</b> / <b>{{ maxSelectable }}</b>
                </span>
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

        <div class="grid-2">
          <div class="field-col">
            <label>Asosiy e'lon matni</label>
            <textarea
                v-model="message"
                rows="5"
                required
                placeholder="E'lon matnini kiriting..."
            ></textarea>
          </div>

          <div class="field-col">
            <label>Qo'shimcha / muqobil matn (ixtiyoriy)</label>
            <textarea
                v-model="altMessage"
                rows="5"
                placeholder="Masalan: oxirgi xabar 'salom' bo'lsa yuboriladigan matn yoki izoh..."
            ></textarea>
          </div>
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
            <label>Rasmlar (bir nechta tanlash mumkin)</label>
            <input
                type="file"
                accept="image/*"
                multiple
                @change="onSelectImages"
            />
          </div>
        </div>

        <div v-if="imagePreviews.length > 0" class="preview-section">
          <div class="preview-head">
            <span>Tanlangan rasmlar ({{ imagePreviews.length }} ta)</span>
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
        <p v-if="successMsg" class="success">{{ successMsg }}</p>

        <div class="actions">
          <button type="submit" class="primary-btn" :disabled="submitting">
            {{ submitting ? "Saqlanmoqda..." : "E'lonni yaratish" }}
          </button>
        </div>
      </form>
    </div>

    <div v-if="loadingTasks" class="empty-card">E'lonlar yuklanmoqda...</div>

    <div v-else-if="tasks.length > 0" class="tasks-list">
      <div v-for="task in tasks" :key="task._id || task.id" class="card task-card">
        <div class="task-top">
          <div>
            <h4>{{ task.title || "Nomsiz e'lon" }}</h4>
            <p class="task-meta">
              Manzil: <code>{{ task.groupId }}</code> · Oraliq: <b>{{ formatTaskIntervalMin(task.intervalSec) }} daqiqa</b>
            </p>
          </div>

          <div class="task-actions">
            <span class="status-badge" :class="{ active: task.isActive !== false }">
              {{ task.isActive !== false ? "Faol" : "To'xtagan" }}
            </span>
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

        <p class="task-msg">{{ task.message }}</p>
        <p v-if="task.altMessage" class="task-alt">
          <b>Qo'shimcha matn:</b> {{ task.altMessage }}
        </p>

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
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { apiRequest } from "../api/http";
import { getTelegramDialogsApi } from "../api/telegram";

type PlanType = "free" | "pro" | "ultra";
type TargetKind = "user" | "group" | "channel";

interface TargetItem {
  id: string;
  kind: TargetKind;
  title?: string;
}

interface TariffConfig {
  maxSelectable: number;
  minIntervalSec: number;
  maxIntervalSec: number;
}

interface BrowseApiResponse {
  plan?: string;
  tariff?: string;
  telegramConnected?: boolean;
  errorMessage?: string;
  maxSelectable?: number;
  maxTargets?: number;
  limit?: number;
  tariffLimit?: number;
  minIntervalSec?: number;
  maxIntervalSec?: number;
  minInterval?: number;
  maxInterval?: number;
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
  message: string;
  altMessage?: string;
  intervalSec: number;
  isActive?: boolean;
  images?: string[];
  imagePaths?: string[];
  imagePath?: string;
}

const PLAN_CONFIGS: Record<PlanType, TariffConfig> = {
  free: { maxSelectable: 1, minIntervalSec: 600, maxIntervalSec: 3600 },
  pro: { maxSelectable: 10, minIntervalSec: 120, maxIntervalSec: 3600 },
  ultra: { maxSelectable: 25, minIntervalSec: 60, maxIntervalSec: 3600 },
};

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

const tasks = ref<TaskItem[]>([]);
const loadingTasks = ref(false);
const showCreateForm = ref(false);
const deletingId = ref<string | null>(null);

const title = ref("");
const groupId = ref("");
const message = ref("");
const altMessage = ref("");

const currentPlan = ref<PlanType>("pro");
const apiLimit = ref<number | null>(null);
const apiMinInterval = ref<number | null>(null);
const apiMaxInterval = ref<number | null>(null);

const minIntervalSec = computed(() => {
  const fallbackMin = PLAN_CONFIGS[currentPlan.value]?.minIntervalSec ?? 60;
  if (typeof apiMinInterval.value === "number" && apiMinInterval.value > 0) {
    return Math.max(fallbackMin, apiMinInterval.value);
  }
  return fallbackMin;
});

const maxIntervalSec = computed(() => {
  const fallbackMax = PLAN_CONFIGS[currentPlan.value]?.maxIntervalSec ?? 3600;
  if (typeof apiMaxInterval.value === "number" && apiMaxInterval.value >= minIntervalSec.value) {
    return Math.min(fallbackMax, apiMaxInterval.value);
  }
  return Math.max(fallbackMax, minIntervalSec.value);
});

const minIntervalMin = computed(() => Math.max(1, Math.ceil(minIntervalSec.value / 60)));
const maxIntervalMin = computed(() => Math.max(minIntervalMin.value, Math.floor(maxIntervalSec.value / 60)));

const intervalMin = ref<number>(minIntervalMin.value);
const intervalError = ref("");

const sourceBoxRef = ref<HTMLElement | null>(null);
const comboInputEl = ref<HTMLInputElement | null>(null);

function normalizePlan(raw?: string): PlanType | null {
  if (!raw) return null;
  const p = raw.trim().toLowerCase();
  if (p === "free" || p === "bepul") return "free";
  if (p === "pro") return "pro";
  if (p === "ultra" || p === "vip") return "ultra";
  return null;
}

function extractApiLimit(res?: BrowseApiResponse): number | null {
  if (!res) return null;
  const candidates = [res.maxSelectable, res.maxTargets, res.limit, res.tariffLimit];
  for (const val of candidates) {
    if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
      return Math.floor(val);
    }
  }
  return null;
}

const maxSelectable = computed(() => {
  const planLimit = PLAN_CONFIGS[currentPlan.value]?.maxSelectable ?? 1;
  if (typeof apiLimit.value === "number" && apiLimit.value > 0) {
    return Math.max(1, Math.min(planLimit, Math.floor(apiLimit.value)));
  }
  return Math.max(1, planLimit);
});

const isLimitReached = computed(() => selectedTargets.value.length >= maxSelectable.value);
const planLabel = computed(() => `${currentPlan.value.toUpperCase()} (max ${maxSelectable.value})`);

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
    const kindMatch = `${item.kind} ${kindLabel(item.kind)}`.toLowerCase().includes(q);
    return idMatch || titleMatch || kindMatch;
  });
});

const imagePreviews = ref<ImagePreviewItem[]>([]);
const submitting = ref(false);
const errorMsg = ref("");
const successMsg = ref("");

let browseDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let latestRequestId = 0;

function validateInterval(): boolean {
  const val = Number(intervalMin.value);
  const minVal = minIntervalMin.value;
  const maxVal = maxIntervalMin.value;

  if (!Number.isFinite(val) || val < minVal) {
    intervalError.value = `Oraliq kam: tarif bo'yicha eng kami ${minVal} daqiqa bo'lishi kerak.`;
    return false;
  }

  if (val > maxVal) {
    intervalError.value = `Oraliq ko'p: tarif bo'yicha eng ko'pi ${maxVal} daqiqa bo'lishi kerak.`;
    return false;
  }

  intervalError.value = "";
  return true;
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

  selectedTargets.value = unique.slice(0, limit);
}

watch(maxSelectable, () => {
  enforceSelectionLimit();
});

watch([minIntervalMin, maxIntervalMin], () => {
  if (Number(intervalMin.value) < minIntervalMin.value) {
    intervalMin.value = minIntervalMin.value;
  } else if (Number(intervalMin.value) > maxIntervalMin.value) {
    intervalMin.value = maxIntervalMin.value;
  }
  validateInterval();
});

function focusComboInput() {
  comboInputEl.value?.focus();
}

function kindLabel(kind: TargetKind): string {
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
    targetError.value = `Tarifingiz bo'yicha maksimum ${limit} ta belgilash mumkin.`;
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

function applyTariffFromApi(res?: BrowseApiResponse) {
  const parsedPlan = normalizePlan(res?.plan || res?.tariff);
  if (parsedPlan) {
    currentPlan.value = parsedPlan;
  }

  const parsedLimit = extractApiLimit(res);
  if (parsedLimit !== null) {
    apiLimit.value = parsedLimit;
  }

  const rawMin = res?.minIntervalSec ?? res?.minInterval;
  if (typeof rawMin === "number" && Number.isFinite(rawMin) && rawMin > 0) {
    apiMinInterval.value = Math.floor(rawMin);
  }

  const rawMax = res?.maxIntervalSec ?? res?.maxInterval;
  if (typeof rawMax === "number" && Number.isFinite(rawMax) && rawMax > 0) {
    apiMaxInterval.value = Math.floor(rawMax);
  }

  enforceSelectionLimit();
  validateInterval();
}

async function loadTelegramMappedTargets(peer: string): Promise<TargetItem[] | null> {
  if (typeof getTelegramDialogsApi === "function") {
    try {
      const tgRes = await getTelegramDialogsApi();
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

  applyTariffFromApi(browseRes);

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

    applyTariffFromApi(browseRes);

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
    const res = await apiRequest<TaskItem[] | { tasks?: TaskItem[]; data?: TaskItem[] }>("/api/tasks");
    const list = Array.isArray(res) ? res : res?.tasks || res?.data || [];
    tasks.value = list;
    if (tasks.value.length === 0) {
      showCreateForm.value = true;
    }
  } catch {
    tasks.value = [];
    showCreateForm.value = true;
  } finally {
    loadingTasks.value = false;
  }
}

function onSelectImages(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = input.files ? Array.from(input.files) : [];
  if (!files.length) return;

  for (const file of files) {
    if (!file.type.startsWith("image/")) continue;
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
}

function clearImages() {
  for (const item of imagePreviews.value) {
    URL.revokeObjectURL(item.url);
  }
  imagePreviews.value = [];
}

async function onCreateAd() {
  errorMsg.value = "";
  successMsg.value = "";

  enforceSelectionLimit();
  const finalTargets = selectedTargets.value.slice(0, maxSelectable.value);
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
    formData.append("altMessage", altMessage.value);
    formData.append("intervalSec", String(intervalInSec));

    if (finalTargets.length > 0) {
      formData.append("targets", JSON.stringify(finalTargets));
    }

    for (const item of imagePreviews.value) {
      formData.append("images", item.file);
    }

    await apiRequest("/api/tasks", {
      method: "POST",
      body: formData,
    });

    successMsg.value = "E'lon muvaffaqiyatli yaratildi!";
    title.value = "";
    groupId.value = "";
    message.value = "";
    altMessage.value = "";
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
  try {
    const token = localStorage.getItem("token");
    await apiRequest(`/api/tasks/${id}`, {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    console.log(id);
    await fetchTasks();
  } catch (err) {
    errorMsg.value =
        err instanceof Error ? err.message : "E'lonni o'chirishda xatolik";
  } finally {
    deletingId.value = null;
  }
}
onMounted(() => {
  validateInterval();
  void fetchTasks();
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
  gap: 16px;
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
}

.sub {
  margin: 4px 0 0;
  color: #6b7280;
  font-size: 14px;
}

.card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 20px;
}

.card h3 {
  margin: 0 0 16px;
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

.field-col {
  min-width: 0;
}

.source-dropdown-wrap {
  position: relative;
}

label {
  display: block;
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 6px;
  color: #374151;
}

.combo-input-box {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 42px;
  max-height: 76px;
  overflow: auto;
  padding: 6px 10px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #fff;
  box-sizing: border-box;
  cursor: text;
}

.combo-input-box:focus-within {
  border-color: #2563eb;
}

.in-input-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: #dbeafe;
  color: #1e40af;
  font-size: 12px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
}

.in-chip-remove {
  background: transparent;
  border: none;
  color: inherit;
  cursor: pointer;
  padding: 0;
  font-size: 11px;
  line-height: 1;
}

.combo-text-input {
  flex: 1 0 120px;
  min-width: 90px;
  border: none !important;
  outline: none;
  padding: 2px 4px !important;
  font-family: inherit;
  font-size: 14px;
  background: transparent;
  box-sizing: border-box;
}

input,
textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  font-family: inherit;
  font-size: 14px;
  box-sizing: border-box;
}

textarea {
  resize: vertical;
}

.field-hint {
  margin: 6px 0 0;
  font-size: 12px;
  color: #6b7280;
}

.field-hint-error {
  margin-top: 6px;
}

.target-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 40;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  border-radius: 12px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.14);
}

.target-picker-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: #334155;
}

.picker-actions {
  display: flex;
  gap: 10px;
}

.link-btn {
  background: transparent;
  border: none;
  color: #2563eb;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  padding: 0;
}

.picker-empty {
  font-size: 13px;
  color: #6b7280;
  padding: 8px 4px;
}

.target-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 150px;
  overflow: auto;
  padding-right: 2px;
}

.target-option {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  font-size: 13px;
  white-space: nowrap;
  min-width: 0;
}

.target-option input[type="checkbox"] {
  width: auto;
  margin: 0;
  flex-shrink: 0;
}

.target-option.checked {
  border-color: #2563eb;
  background: #eff6ff;
}

.target-option.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.target-kind {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #1e293b;
  flex-shrink: 0;
}

.target-title {
  flex: 1 0 auto;
  font-weight: 500;
  color: #0f172a;
}

.target-id {
  font-size: 11px;
  color: #64748b;
  flex-shrink: 0;
}

.preview-section {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 12px;
  background: #f9fafb;
}

.preview-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 10px;
}

.link-danger {
  background: transparent;
  border: none;
  color: #dc2626;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 10px;
}

.preview-item {
  position: relative;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.preview-item img {
  width: 100%;
  height: 96px;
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
  background: rgba(17, 24, 39, 0.78);
  color: #fff;
  cursor: pointer;
  font-size: 12px;
}

.img-name {
  padding: 5px 6px;
  font-size: 11px;
  color: #4b5563;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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

.task-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  flex-wrap: wrap;
}

.task-top h4 {
  margin: 0;
  font-size: 16px;
}

.task-meta {
  margin: 4px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.task-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-badge {
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f3f4f6;
  color: #4b5563;
}

.status-badge.active {
  background: #dcfce7;
  color: #15803d;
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

.task-msg {
  margin: 0;
  white-space: pre-line;
  font-size: 14px;
  color: #111827;
}

.task-alt {
  margin: 0;
  font-size: 13px;
  color: #4b5563;
  background: #f9fafb;
  padding: 8px 12px;
  border-radius: 8px;
}

.task-thumbs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.task-thumbs img {
  width: 76px;
  height: 76px;
  object-fit: cover;
  border-radius: 8px;
  border: 1px solid #e5e7eb;
}

.empty-card {
  background: #fff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 20px;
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

@media (max-width: 768px) {
  .grid-2 {
    grid-template-columns: 1fr;
  }
}
</style>