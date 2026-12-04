<template>
  <div class="stats-promo-page">
    <!-- 1. Statistika bo'limi -->
    <div class="admin-card">
      <div class="admin-head">
        <div>
          <h2>Pullik tariflar va foydalanuvchilar statistikasi</h2>
          <p class="sub">
            Kimlar pullik (PRO / ULTRA) tarifda ishlayotganini va umumiy tarif taqsimotini ko‘ring
          </p>
        </div>

        <div class="head-tools">
          <span class="stat-pill">
            Pullik: {{ paidUsers.length }} / {{ regularUsers.length }} ({{ paidSharePercent }}%)
          </span>
          <button
              type="button"
              class="btn-secondary"
              :disabled="usersLoading"
              @click="loadUsers"
          >
            {{ usersLoading ? "Yuklanmoqda..." : "Yangilash" }}
          </button>
        </div>
      </div>

      <p v-if="usersErr" class="alert error">{{ usersErr }}</p>

      <div class="kpi-grid">
        <div class="kpi-box">
          <span class="kpi-label">Jami foydalanuvchilar</span>
          <strong class="kpi-value">{{ regularUsers.length }}</strong>
          <span class="kpi-hint">Admin hisobga olinmagan</span>
        </div>

        <div class="kpi-box kpi-paid">
          <span class="kpi-label">Pullik foydalanuvchilar</span>
          <strong class="kpi-value">{{ paidUsers.length }}</strong>
          <span class="kpi-hint">PRO: {{ proUsers.length }} • ULTRA: {{ ultraUsers.length }}</span>
        </div>

        <div class="kpi-box">
          <span class="kpi-label">Bepul (FREE) tarif</span>
          <strong class="kpi-value">{{ freeUsers.length }}</strong>
          <span class="kpi-hint">Asosiy limitlarda</span>
        </div>

        <div class="kpi-box kpi-warn">
          <span class="kpi-label">3 kun ichida tugaydi</span>
          <strong class="kpi-value">{{ expiringSoonUsers.length }}</strong>
          <span class="kpi-hint">Muddati yaqinlashgan tariflar</span>
        </div>
      </div>

      <div v-if="regularUsers.length > 0" class="distribution-bar">
        <div
            class="bar-seg seg-free"
            :style="{ width: `${percentOfTotal(freeUsers.length)}%` }"
            :title="`FREE: ${freeUsers.length} (${percentOfTotal(freeUsers.length)}%)`"
        />
        <div
            class="bar-seg seg-pro"
            :style="{ width: `${percentOfTotal(proUsers.length)}%` }"
            :title="`PRO: ${proUsers.length} (${percentOfTotal(proUsers.length)}%)`"
        />
        <div
            class="bar-seg seg-ultra"
            :style="{ width: `${percentOfTotal(ultraUsers.length)}%` }"
            :title="`ULTRA: ${ultraUsers.length} (${percentOfTotal(ultraUsers.length)}%)`"
        />
      </div>

      <div class="paid-section">
        <div class="section-row">
          <h3>Pullik tarifda ishlayotgan foydalanuvchilar</h3>
          <div class="filter-tabs">
            <button
                type="button"
                class="tab-btn"
                :class="{ active: paidFilter === 'all' }"
                @click="paidFilter = 'all'"
            >
              Barchasi ({{ paidUsers.length }})
            </button>
            <button
                type="button"
                class="tab-btn"
                :class="{ active: paidFilter === 'pro' }"
                @click="paidFilter = 'pro'"
            >
              PRO ({{ proUsers.length }})
            </button>
            <button
                type="button"
                class="tab-btn"
                :class="{ active: paidFilter === 'ultra' }"
                @click="paidFilter = 'ultra'"
            >
              ULTRA ({{ ultraUsers.length }})
            </button>
          </div>
        </div>

        <div v-if="visiblePaidUsers.length > 0" class="table-wrap">
          <table class="mini-table">
            <thead>
            <tr>
              <th>Foydalanuvchi</th>
              <th>Tarif</th>
              <th>Tugash sanasi</th>
              <th class="th-right">Holat</th>
            </tr>
            </thead>
            <tbody>
            <tr v-for="u in visiblePaidUsers" :key="userKey(u)">
              <td>
                <div class="user-inline">
                  <span class="avatar-sm">{{ avatarLetter(u) }}</span>
                  <div>
                    <div class="primary-txt">{{ u.email || u.username || u.name || userKey(u) }}</div>
                    <div v-if="u.name && u.email" class="sub-txt">{{ u.name }}</div>
                  </div>
                </div>
              </td>
              <td>
                  <span class="plan-badge" :class="`plan-${normalizePlan(u.plan)}`">
                    {{ normalizePlan(u.plan).toUpperCase() }}
                  </span>
              </td>
              <td>
                <span class="date-txt">{{ formatExpiry(u.planExpiresAt) }}</span>
              </td>
              <td class="td-right">
                  <span class="status-chip" :class="expiryClass(u.planExpiresAt)">
                    {{ expiryLabel(u.planExpiresAt) }}
                  </span>
              </td>
            </tr>
            </tbody>
          </table>
        </div>

        <div v-else class="empty-box">
          Hozircha tanlangan pullik tarifda foydalanuvchi yo‘q.
        </div>
      </div>
    </div>

    <!-- 2. Reklama banneri qo'yish / tahrirlash / o'chirish bo'limi -->
    <div class="admin-card">
      <div class="admin-head">
        <div>
          <h2>Reklama banneri qo‘yish (Promo / E'lon)</h2>
          <p class="sub">
            Rasm yoki GIF bannerning orqa foniga tushadi, video esa to‘liq orqa fonda chiroyli ko‘rinadi
          </p>
        </div>

        <div class="head-tools">
          <label class="toggle-wrap">
            <input v-model="banner.enabled" type="checkbox" />
            <span>{{ banner.enabled ? "Banner faol" : "Banner o‘chirilgan" }}</span>
          </label>
          <button
              type="button"
              class="btn-primary"
              :disabled="savingBanner"
              @click="saveBanner"
          >
            {{ savingBanner ? "Saqlanmoqda..." : "Bannerni saqlash" }}
          </button>
        </div>
      </div>

      <p v-if="bannerSavedMsg" class="alert success">{{ bannerSavedMsg }}</p>
      <p v-if="bannerErrMsg" class="alert error">{{ bannerErrMsg }}</p>

      <div class="banner-form">
        <label class="field-item">
          <span>Badge / Yorliq</span>
          <input v-model.trim="banner.badge" type="text" placeholder="Masalan: AKSIYA yoki YANGILIK" />
        </label>

        <label class="field-item">
          <span>Sarlavha</span>
          <input v-model.trim="banner.title" type="text" placeholder="Masalan: PRO tarifga 20% chegirma!" />
        </label>

        <label class="field-item">
          <span>Tugma matni</span>
          <input v-model.trim="banner.ctaText" type="text" placeholder="Masalan: Batafsil" />
        </label>

        <label class="field-item">
          <span>Havola (URL)</span>
          <input v-model.trim="banner.ctaUrl" type="text" placeholder="https://... yoki /tasks" />
        </label>

        <label class="field-item">
          <span>Media turi</span>
          <select v-model="banner.mediaType" @change="onMediaTypeChange">
            <option value="none">Media yo‘q (faqat gradient fon)</option>
            <option value="image">Orqa fon Rasm / GIF</option>
            <option value="video">Orqa fon Video</option>
          </select>
        </label>

        <label class="field-item">
          <span>Rasm / GIF / Video havolasi (URL)</span>
          <input
              v-model.trim="banner.mediaUrl"
              type="text"
              :disabled="banner.mediaType === 'none'"
              placeholder="https://... (jpg, png, gif, webp, mp4)"
              @input="onMediaUrlInput"
          />
        </label>

        <label v-if="banner.mediaType !== 'none'" class="field-item span-2">
          <span>
            Fayldan yuklash ({{ banner.mediaType === "video" ? "MP4 / WEBM" : "JPG / PNG / GIF / WEBP (tavsiya: 4MB gacha)" }})
          </span>
          <input
              type="file"
              :accept="banner.mediaType === 'video' ? 'video/*' : 'image/*,.gif'"
              @change="onBannerFileChange"
          />
        </label>

        <label class="field-item span-2">
          <span>Reklama matni</span>
          <input
              v-model.trim="banner.description"
              type="text"
              placeholder="Qisqa va aniq reklama matnini kiriting..."
          />
        </label>
      </div>

      <!-- Joylangan e'lon / banner ro'yxati (Tahrirlash va O'chirish bilan) -->
      <div class="published-section">
        <div class="section-row">
          <h3>Joylangan banner / e'lon</h3>
          <div v-if="hasPublishedBanner" class="banner-actions">
            <button
                type="button"
                class="btn-edit"
                @click="startEditBanner"
            >
              Tahrirlash
            </button>
            <button
                type="button"
                class="btn-delete"
                :disabled="deletingBanner"
                @click="deleteBanner"
            >
              {{ deletingBanner ? "O‘chirilmoqda..." : "O‘chirish" }}
            </button>
          </div>
        </div>

        <div v-if="hasPublishedBanner" class="published-card">
          <div class="published-top">
            <span class="status-chip" :class="savedBanner.enabled ? 'chip-ok' : 'chip-warn'">
              {{ savedBanner.enabled ? "Faol (ko‘rinmoqda)" : "O‘chirilgan" }}
            </span>
            <span class="media-tag">
              Media: {{ mediaTypeLabel(savedBanner.mediaType, savedBanner.mediaUrl) }}
            </span>
          </div>

          <!-- Video yoki Rasm/GIF to'liq orqa fonda -->
          <div
              class="hero-banner"
              :class="{
              'has-bg-media': effectiveMediaType(savedBanner) !== 'none' && Boolean(savedBanner.mediaUrl),
            }"
              :style="bannerBgStyle(savedBanner)"
          >
            <video
                v-if="effectiveMediaType(savedBanner) === 'video' && savedBanner.mediaUrl"
                :src="savedBanner.mediaUrl"
                class="hero-bg-video"
                autoplay
                muted
                loop
                playsinline
            />

            <div class="hero-overlay"></div>
            <div class="hero-glow"></div>

            <div class="hero-inner">
              <div class="hero-content">
                <span v-if="savedBanner.badge" class="hero-badge">
                  ✦ {{ savedBanner.badge }}
                </span>
                <strong class="hero-title">
                  {{ savedBanner.title || "Sarlavhasiz e'lon" }}
                </strong>
                <p v-if="savedBanner.description" class="hero-desc">
                  {{ savedBanner.description }}
                </p>
                <small v-if="savedBanner.ctaUrl" class="hero-url">
                  Havola: {{ savedBanner.ctaUrl }}
                </small>
              </div>

              <div class="hero-right">
                <a
                    v-if="savedBanner.ctaText"
                    :href="resolveBannerHref(savedBanner.ctaUrl)"
                    class="hero-cta"
                    :target="isExternalUrl(savedBanner.ctaUrl) ? '_blank' : undefined"
                    :rel="isExternalUrl(savedBanner.ctaUrl) ? 'noopener noreferrer' : undefined"
                    @click="onBannerCtaClick($event, savedBanner.ctaUrl)"
                >
                  {{ savedBanner.ctaText }} →
                </a>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="empty-box">
          Hozircha joylangan reklama banneri yo‘q. Yuqoridagi forma orqali yangi banner qo‘shing.
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { apiRequest } from "../api/http";

interface StatUser {
  _id?: string;
  id?: string;
  email?: string;
  username?: string;
  name?: string;
  role?: string;
  plan?: string;
  planExpiresAt?: string | Date | null;
}

type BannerMediaType = "none" | "image" | "video";

interface PromoBannerForm {
  enabled: boolean;
  badge: string;
  title: string;
  description: string;
  ctaText: string;
  ctaUrl: string;
  mediaType: BannerMediaType;
  mediaUrl: string;
}

function createEmptyBanner(): PromoBannerForm {
  return {
    enabled: true,
    badge: "REKLAMA",
    title: "",
    description: "",
    ctaText: "Batafsil",
    ctaUrl: "",
    mediaType: "none",
    mediaUrl: "",
  };
}

const router = useRouter();
const users = ref<StatUser[]>([]);
const usersLoading = ref(false);
const usersErr = ref("");
const paidFilter = ref<"all" | "pro" | "ultra">("all");

const savingBanner = ref(false);
const deletingBanner = ref(false);
const bannerSavedMsg = ref("");
const bannerErrMsg = ref("");

const banner = reactive<PromoBannerForm>(createEmptyBanner());
const savedBanner = reactive<PromoBannerForm>({
  enabled: false,
  badge: "",
  title: "",
  description: "",
  ctaText: "",
  ctaUrl: "",
  mediaType: "none",
  mediaUrl: "",
});

const hasPublishedBanner = computed(() => {
  return Boolean(
      savedBanner.title.trim() ||
      savedBanner.description.trim() ||
      savedBanner.mediaUrl.trim()
  );
});

function resolveBannerHref(url?: string): string {
  const clean = String(url || "").trim();
  if (!clean) return "#";
  if (/^(https?:\/\/|\/|#)/i.test(clean)) return clean;
  return `https://${clean}`;
}

function isExternalUrl(url?: string): boolean {
  const target = resolveBannerHref(url);
  return /^https?:\/\//i.test(target);
}

function onBannerCtaClick(e: MouseEvent, url?: string) {
  const targetUrl = resolveBannerHref(url);
  if (targetUrl === "#") {
    e.preventDefault();
    return;
  }

  if (isExternalUrl(targetUrl)) {
    return;
  }

  if (targetUrl.startsWith("/")) {
    e.preventDefault();
    void router.push(targetUrl);
  }
}

function detectMediaTypeFromData(rawType: unknown, rawUrl: unknown): BannerMediaType {
  const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
  const t = String(rawType || "").trim().toLowerCase();

  if (t === "video" || /^data:video\//i.test(url) || /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)) {
    return url ? "video" : "none";
  }

  if (
      t === "image" ||
      t === "gif" ||
      /^data:image\//i.test(url) ||
      /\.(jpg|jpeg|png|gif|webp|avif|svg)(\?.*)?$/i.test(url)
  ) {
    return url ? "image" : "none";
  }

  return url ? "image" : "none";
}

function effectiveMediaType(item: PromoBannerForm): BannerMediaType {
  if (!item.mediaUrl || !item.mediaUrl.trim()) return "none";
  return detectMediaTypeFromData(item.mediaType, item.mediaUrl);
}

function bannerBgStyle(item: PromoBannerForm): Record<string, string> {
  if (effectiveMediaType(item) === "image" && item.mediaUrl) {
    const safeUrl = item.mediaUrl.replace(/"/g, "%22");
    return {
      backgroundImage: `url("${safeUrl}")`,
    };
  }
  return {};
}

function normalizePlan(p?: string): "free" | "pro" | "ultra" {
  const v = String(p || "free").toLowerCase();
  if (v === "pro") return "pro";
  if (v === "ultra" || v === "vip") return "ultra";
  return "free";
}

function userKey(u: StatUser): string {
  return String(u._id || u.id || u.email || u.username || u.name || Math.random());
}

function avatarLetter(u: StatUser): string {
  const label = (u.name || u.email || u.username || "U").trim();
  return label.charAt(0).toUpperCase() || "U";
}

const regularUsers = computed(() =>
    users.value.filter((u) => String(u.role || "").toLowerCase() !== "admin")
);

const freeUsers = computed(() =>
    regularUsers.value.filter((u) => normalizePlan(u.plan) === "free")
);

const proUsers = computed(() =>
    regularUsers.value.filter((u) => normalizePlan(u.plan) === "pro")
);

const ultraUsers = computed(() =>
    regularUsers.value.filter((u) => normalizePlan(u.plan) === "ultra")
);

const paidUsers = computed(() =>
    regularUsers.value.filter((u) => {
      const p = normalizePlan(u.plan);
      return p === "pro" || p === "ultra";
    })
);

const visiblePaidUsers = computed(() => {
  if (paidFilter.value === "pro") return proUsers.value;
  if (paidFilter.value === "ultra") return ultraUsers.value;
  return paidUsers.value;
});

const paidSharePercent = computed(() => {
  if (regularUsers.value.length === 0) return 0;
  return Math.round((paidUsers.value.length / regularUsers.value.length) * 100);
});

function percentOfTotal(count: number): number {
  if (regularUsers.value.length === 0) return 0;
  return Math.round((count / regularUsers.value.length) * 100);
}

function parseExpiryDate(val?: string | Date | null): Date | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

const expiringSoonUsers = computed(() => {
  const now = Date.now();
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  return paidUsers.value.filter((u) => {
    const exp = parseExpiryDate(u.planExpiresAt);
    if (!exp) return false;
    const diff = exp.getTime() - now;
    return diff > 0 && diff <= threeDaysMs;
  });
});

function formatExpiry(val?: string | Date | null): string {
  const d = parseExpiryDate(val);
  if (!d) return "Cheklanmagan / ko‘rsatilmagan";
  return d.toLocaleDateString("uz-UZ", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function expiryLabel(val?: string | Date | null): string {
  const d = parseExpiryDate(val);
  if (!d) return "Faol";
  const diffDays = Math.ceil((d.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (diffDays <= 0) return "Muddati tugagan";
  if (diffDays <= 3) return `${diffDays} kun qoldi`;
  return "Faol";
}

function expiryClass(val?: string | Date | null): string {
  const d = parseExpiryDate(val);
  if (!d) return "chip-ok";
  const diffDays = Math.ceil((d.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (diffDays <= 0) return "chip-expired";
  if (diffDays <= 3) return "chip-warn";
  return "chip-ok";
}

function mediaTypeLabel(type: BannerMediaType, url: string): string {
  const kind = detectMediaTypeFromData(type, url);
  if (kind === "video") return "Video (Orqa fon)";
  if (kind === "image") {
    const isGif =
        String(type).toLowerCase() === "gif" ||
        /^data:image\/gif/i.test(url) ||
        /\.gif(\?.*)?$/i.test(url);
    return isGif ? "GIF (Orqa fon)" : "Rasm (Orqa fon)";
  }
  return "Matnli";
}

function onMediaTypeChange() {
  if (banner.mediaType === "none") {
    banner.mediaUrl = "";
  }
}

function onMediaUrlInput() {
  if (!banner.mediaUrl) return;
  const detected = detectMediaTypeFromData(banner.mediaType, banner.mediaUrl);
  if (detected !== "none") {
    banner.mediaType = detected;
  }
}

function onBannerFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  bannerErrMsg.value = "";

  const maxBytes = 4 * 1024 * 1024;
  if (file.size > maxBytes) {
    bannerErrMsg.value =
        "Fayl hajmi 4 MB dan katta. Serverda saqlanish uchun kichikroq fayl yoki tashqi URL ishlating.";
  }

  const isVideo = file.type.startsWith("video/") || /\.(mp4|webm|ogg|mov)$/i.test(file.name);
  const isImage =
      file.type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp|avif)$/i.test(file.name);

  if (!isVideo && !isImage) {
    bannerErrMsg.value = "Faqat rasm, GIF yoki video fayl tanlang.";
    return;
  }

  banner.mediaType = isVideo ? "video" : "image";

  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === "string") {
      banner.mediaUrl = reader.result;
    }
  };
  reader.readAsDataURL(file);
}

function applyItemToState(item: any) {
  const url = typeof item?.mediaUrl === "string" ? item.mediaUrl : "";
  const normalized: PromoBannerForm = {
    enabled: Boolean(item?.enabled),
    badge: typeof item?.badge === "string" ? item.badge : "REKLAMA",
    title: typeof item?.title === "string" ? item.title : "",
    description: typeof item?.description === "string" ? item.description : "",
    ctaText: typeof item?.ctaText === "string" ? item.ctaText : "",
    ctaUrl: typeof item?.ctaUrl === "string" ? item.ctaUrl : "",
    mediaType: detectMediaTypeFromData(item?.mediaType, url),
    mediaUrl: url,
  };

  Object.assign(savedBanner, normalized);
  if (normalized.title || normalized.description || normalized.mediaUrl) {
    Object.assign(banner, normalized);
  }
}

function startEditBanner() {
  Object.assign(banner, {
    enabled: savedBanner.enabled,
    badge: savedBanner.badge,
    title: savedBanner.title,
    description: savedBanner.description,
    ctaText: savedBanner.ctaText,
    ctaUrl: savedBanner.ctaUrl,
    mediaType: savedBanner.mediaType,
    mediaUrl: savedBanner.mediaUrl,
  });
  bannerSavedMsg.value = "Banner tahrirlash uchun formaga yuklandi.";
  setTimeout(() => {
    bannerSavedMsg.value = "";
  }, 2500);
}

async function loadUsers() {
  usersLoading.value = true;
  usersErr.value = "";
  try {
    const res = await apiRequest<any>("/api/admin/users");
    users.value = Array.isArray(res) ? res : res?.users || res?.data || [];
  } catch (e: any) {
    usersErr.value = e?.message || "Foydalanuvchilarni yuklashda xato";
  } finally {
    usersLoading.value = false;
  }
}

async function loadBanner() {
  bannerErrMsg.value = "";
  try {
    const res = await apiRequest<{ banner?: any }>("/api/admin/promo-banner");
    if (res?.banner) {
      applyItemToState(res.banner);
    }
  } catch {
    // Banner hali saqlanmagan bo'lsa bo'sh holatda qoladi
  }
}

async function saveBanner() {
  savingBanner.value = true;
  bannerSavedMsg.value = "";
  bannerErrMsg.value = "";

  const cleanUrl = banner.mediaUrl.trim();
  const finalMediaType = cleanUrl ? detectMediaTypeFromData(banner.mediaType, cleanUrl) : "none";

  const payload: PromoBannerForm = {
    enabled: banner.enabled,
    badge: banner.badge,
    title: banner.title,
    description: banner.description,
    ctaText: banner.ctaText,
    ctaUrl: banner.ctaUrl,
    mediaType: finalMediaType,
    mediaUrl: cleanUrl,
  };

  try {
    const res = await apiRequest<{ message?: string; banner?: any }>("/api/admin/promo-banner", {
      method: "PUT",
      body: JSON.stringify(payload),
    });

    if (res?.banner) {
      applyItemToState(res.banner);
    } else {
      Object.assign(savedBanner, payload);
    }

    bannerSavedMsg.value =
        res?.message || "Banner saqlandi va chiroyli ko‘rinishda joylandi!";
    setTimeout(() => {
      bannerSavedMsg.value = "";
    }, 3500);
  } catch (e: any) {
    bannerErrMsg.value = e?.message || "Bannerni saqlashda xatolik yuz berdi.";
  } finally {
    savingBanner.value = false;
  }
}

async function deleteBanner() {
  const confirmed = window.confirm("Joylangan reklama bannerini o‘chirmoqchimisiz?");
  if (!confirmed) return;

  deletingBanner.value = true;
  bannerSavedMsg.value = "";
  bannerErrMsg.value = "";

  try {
    await apiRequest("/api/admin/promo-banner", {
      method: "PUT",
      body: JSON.stringify({
        enabled: false,
        badge: "",
        title: "",
        description: "",
        ctaText: "",
        ctaUrl: "",
        mediaType: "none",
        mediaUrl: "",
      }),
    });

    Object.assign(savedBanner, {
      enabled: false,
      badge: "",
      title: "",
      description: "",
      ctaText: "",
      ctaUrl: "",
      mediaType: "none",
      mediaUrl: "",
    });
    Object.assign(banner, createEmptyBanner());

    bannerSavedMsg.value = "Reklama banneri o‘chirildi.";
    setTimeout(() => {
      bannerSavedMsg.value = "";
    }, 3000);
  } catch (e: any) {
    bannerErrMsg.value = e?.message || "Bannerni o‘chirishda xatolik yuz berdi.";
  } finally {
    deletingBanner.value = false;
  }
}
onMounted(() => {
  void loadUsers();
  void loadBanner();
});
</script>

<style scoped>
.stats-promo-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 15px;
}

.admin-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  padding: 22px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
}

.admin-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.admin-head h2 {
  margin: 0;
  font-size: 20px;
  color: #0f172a;
}

.sub {
  margin: 4px 0 0;
  font-size: 13px;
  color: #64748b;
}

.head-tools {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.stat-pill {
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  background: #dbeafe;
  color: #1d4ed8;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 12px;
}

.kpi-box {
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 14px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.kpi-box.kpi-paid {
  background: #eff6ff;
  border-color: #bfdbfe;
}

.kpi-box.kpi-warn {
  background: #fffbeb;
  border-color: #fde68a;
}

.kpi-label {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.kpi-value {
  font-size: 24px;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.2;
}

.kpi-hint {
  font-size: 11px;
  color: #64748b;
}

.distribution-bar {
  margin-top: 14px;
  height: 10px;
  border-radius: 999px;
  background: #f1f5f9;
  overflow: hidden;
  display: flex;
}

.bar-seg {
  height: 100%;
  transition: width 0.25s ease;
}

.seg-free {
  background: #cbd5e1;
}

.seg-pro {
  background: #2563eb;
}

.seg-ultra {
  background: #d97706;
}

.paid-section,
.published-section {
  margin-top: 20px;
}

.section-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.section-row h3 {
  margin: 0;
  font-size: 15px;
  color: #0f172a;
}

.filter-tabs,
.banner-actions {
  display: inline-flex;
  gap: 8px;
  flex-wrap: wrap;
}

.tab-btn {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.tab-btn.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}

.table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
}

.mini-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.mini-table thead {
  background: #f8fafc;
  border-bottom: 1px solid #e5e7eb;
}

.mini-table th {
  padding: 10px 14px;
  text-align: left;
  font-size: 11px;
  text-transform: uppercase;
  color: #475569;
}

.mini-table td {
  padding: 11px 14px;
  border-bottom: 1px solid #f1f5f9;
  vertical-align: middle;
}

.mini-table tbody tr:last-child td {
  border-bottom: none;
}

.th-right,
.td-right {
  text-align: right;
}

.user-inline {
  display: flex;
  align-items: center;
  gap: 10px;
}

.avatar-sm {
  width: 30px;
  height: 30px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.primary-txt {
  font-weight: 600;
  color: #0f172a;
}

.sub-txt,
.date-txt {
  font-size: 12px;
  color: #64748b;
}

.plan-badge {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
}

.plan-free {
  background: #f3f4f6;
  color: #4b5563;
}

.plan-pro {
  background: #dbeafe;
  color: #1d4ed8;
}

.plan-ultra {
  background: #fef3c7;
  color: #b45309;
}

.status-chip {
  display: inline-block;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}

.chip-ok {
  background: #dcfce7;
  color: #15803d;
}

.chip-warn {
  background: #fef3c7;
  color: #b45309;
}

.chip-expired {
  background: #fef2f2;
  color: #dc2626;
}

.media-tag {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  background: #f1f5f9;
  padding: 3px 10px;
  border-radius: 999px;
}

.btn-primary {
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  padding: 8px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #334155;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.btn-secondary:hover:not(:disabled) {
  background: #f1f5f9;
}

.btn-edit {
  padding: 6px 12px;
  border: 1px solid #bfdbfe;
  border-radius: 9px;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.btn-edit:hover {
  background: #dbeafe;
}

.btn-delete {
  padding: 6px 12px;
  border: 1px solid #fecaca;
  border-radius: 9px;
  background: #fef2f2;
  color: #dc2626;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.btn-delete:hover:not(:disabled) {
  background: #fee2e2;
}

.btn-delete:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.toggle-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
}

.banner-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.field-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.field-item.span-2 {
  grid-column: 1 / -1;
}

.field-item input,
.field-item select {
  padding: 8px 11px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  font-size: 13px;
  color: #0f172a;
  background: #ffffff;
}

.field-item input:disabled {
  background: #f1f5f9;
  color: #94a3b8;
}

.published-card {
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  padding: 14px;
  background: #f8fafc;
}

.published-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-banner {
  position: relative;
  margin-top: 12px;
  min-height: 165px;
  border-radius: 16px;
  background: linear-gradient(125deg, #0f172a 0%, #1d4ed8 55%, #7c3aed 100%);
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  color: #ffffff;
  overflow: hidden;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.24);
  border: 1px solid rgba(255, 255, 255, 0.22);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.hero-banner:hover {
  transform: translateY(-2px);
  box-shadow: 0 18px 40px rgba(37, 99, 235, 0.3);
}

.hero-bg-video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 0;
  pointer-events: none;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
      90deg,
      rgba(9, 13, 28, 0.82) 0%,
      rgba(15, 23, 42, 0.56) 55%,
      rgba(15, 23, 42, 0.38) 100%
  );
  z-index: 1;
}

.hero-banner:not(.has-bg-media) .hero-overlay {
  background: radial-gradient(circle at top right, rgba(255, 255, 255, 0.16), transparent 60%);
}

.hero-glow {
  position: absolute;
  width: 240px;
  height: 240px;
  right: -60px;
  top: -70px;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(96, 165, 250, 0.42), transparent 70%);
  pointer-events: none;
  z-index: 1;
}

.hero-inner {
  position: relative;
  z-index: 2;
  padding: 22px 24px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
}

.hero-content {
  flex: 1;
  min-width: 240px;
  max-width: 660px;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 11px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.32);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  margin-bottom: 8px;
}

.hero-title {
  display: block;
  font-size: 21px;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: -0.01em;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.4);
}

.hero-desc {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.94);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.4);
}

.hero-url {
  display: inline-block;
  margin-top: 8px;
  padding: 3px 9px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.18);
  font-size: 11px;
  color: #e2e8f0;
  word-break: break-all;
}

.hero-right {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  z-index: 2;
}

.hero-cta {
  padding: 11px 18px;
  border-radius: 11px;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
  transition: transform 0.2s ease, background-color 0.2s ease;
}

.hero-cta:hover {
  transform: translateY(-1px) scale(1.02);
  background: #eff6ff;
}

.alert {
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 500;
  margin: 0 0 14px;
}

.alert.success {
  background: #dcfce7;
  color: #15803d;
  border: 1px solid #bbf7d0;
}

.alert.error {
  background: #fef2f2;
  color: #dc2626;
  border: 1px solid #fecaca;
}

.empty-box {
  padding: 22px 16px;
  text-align: center;
  color: #64748b;
  font-size: 13px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
}

@media (max-width: 640px) {
  .banner-form {
    grid-template-columns: 1fr;
  }

  .hero-title {
    font-size: 17px;
  }
}
</style>