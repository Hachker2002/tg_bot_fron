<template>
  <div v-if="activeBanners.length > 0" class="promo-carousel">
    <div
        v-for="(item, idx) in activeBanners"
        v-show="idx === activeIndex"
        :key="item._id || idx"
        class="global-promo-banner"
        :class="{
        'has-bg-media': resolveMediaKind(item) !== 'none' && Boolean(item.mediaUrl),
      }"
        :style="getBannerBgStyle(item)"
    >
      <video
          v-if="resolveMediaKind(item) === 'video' && item.mediaUrl"
          :src="item.mediaUrl"
          class="promo-bg-video"
          autoplay
          muted
          loop
          playsinline
      />

      <div class="promo-overlay"></div>
      <div class="promo-glow"></div>

      <div class="promo-inner">
        <div class="promo-text">
          <span v-if="item.badge" class="promo-badge">✦ {{ item.badge }}</span>
          <strong class="promo-title">{{ item.title }}</strong>
          <p v-if="item.description" class="promo-desc">{{ item.description }}</p>
        </div>

        <a
            v-if="item.ctaText"
            :href="resolveBannerHref(item.ctaUrl)"
            class="promo-btn"
            :target="isExternalUrl(item.ctaUrl) ? '_blank' : undefined"
            :rel="isExternalUrl(item.ctaUrl) ? 'noopener noreferrer' : undefined"
            @click="onActionClick(item, $event)"
        >
          {{ item.ctaText }} →
        </a>
      </div>
    </div>

    <div v-if="activeBanners.length > 1" class="promo-controls">
      <button type="button" class="promo-nav-btn" @click="prevSlide">←</button>
      <div class="promo-dots">
        <button
            v-for="(item, idx) in activeBanners"
            :key="item._id || `dot-${idx}`"
            type="button"
            class="promo-dot"
            :class="{ active: idx === activeIndex }"
            @click="goToSlide(idx)"
        />
      </div>
      <button type="button" class="promo-nav-btn" @click="nextSlide()">→</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import { apiRequest } from "../api/http";

type MediaKind = "none" | "image" | "video";

interface PublicPromoBanner {
  _id?: string;
  enabled: boolean;
  badge?: string;
  title?: string;
  description?: string;
  ctaText?: string;
  ctaUrl?: string;
  mediaType?: MediaKind | "gif";
  mediaUrl?: string;
}

const router = useRouter();
const banners = ref<PublicPromoBanner[]>([]);
const activeIndex = ref(0);

const AUTO_SLIDE_INTERVAL_MS = 2_000;
let slideTimer: ReturnType<typeof setInterval> | null = null;

function stopAutoSlide() {
  if (slideTimer) {
    clearInterval(slideTimer);
    slideTimer = null;
  }
}

function startAutoSlide() {
  stopAutoSlide();
  if (activeBanners.value.length <= 1) return;
  slideTimer = setInterval(() => {
    nextSlide(false);
  }, AUTO_SLIDE_INTERVAL_MS);
}

function detectMediaType(rawType: unknown, rawUrl: unknown): MediaKind {
  const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!url) return "none";

  const t = String(rawType || "").trim().toLowerCase();
  if (
      t === "video" ||
      /^data:video\//i.test(url) ||
      /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url)
  ) {
    return "video";
  }

  return "image";
}

const activeBanners = computed(() =>
    banners.value.filter((b) => Boolean(b.enabled) && Boolean(b.title?.trim()))
);

function resolveMediaKind(item: PublicPromoBanner): MediaKind {
  if (!item.mediaUrl) return "none";
  return detectMediaType(item.mediaType, item.mediaUrl);
}

function getBannerBgStyle(item: PublicPromoBanner): Record<string, string> {
  const style: Record<string, string> = {};
  if (resolveMediaKind(item) === "image" && item.mediaUrl) {
    const safeUrl = item.mediaUrl.replace(/"/g, "%22");
    style.backgroundImage = `url("${safeUrl}")`;
  }
  return style;
}

function resolveBannerHref(url?: string): string {
  const clean = String(url || "").trim();
  if (!clean || /^javascript:/i.test(clean)) return "#";
  if (/^(https?:\/\/|\/|#)/i.test(clean)) return clean;
  return `https://${clean}`;
}

function isExternalUrl(url?: string): boolean {
  return /^https?:\/\//i.test(resolveBannerHref(url));
}

function onActionClick(item: PublicPromoBanner, e: MouseEvent) {
  const targetUrl = resolveBannerHref(item.ctaUrl);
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

function goToSlide(idx: number) {
  if (activeBanners.value.length === 0) return;
  activeIndex.value = idx;
  startAutoSlide();
}

function prevSlide() {
  if (activeBanners.value.length <= 1) return;
  activeIndex.value =
      (activeIndex.value - 1 + activeBanners.value.length) % activeBanners.value.length;
  startAutoSlide();
}

function nextSlide(resetTimer = true) {
  if (activeBanners.value.length <= 1) return;
  activeIndex.value = (activeIndex.value + 1) % activeBanners.value.length;
  if (resetTimer) {
    startAutoSlide();
  }
}

function normalizeItem(raw: PublicPromoBanner): PublicPromoBanner {
  const cleanUrl = typeof raw.mediaUrl === "string" ? raw.mediaUrl.trim() : "";
  return {
    _id: raw._id,
    enabled: Boolean(raw.enabled),
    badge: typeof raw.badge === "string" ? raw.badge : "",
    title: typeof raw.title === "string" ? raw.title : "",
    description: typeof raw.description === "string" ? raw.description : "",
    ctaText: typeof raw.ctaText === "string" ? raw.ctaText : "",
    ctaUrl: typeof raw.ctaUrl === "string" ? raw.ctaUrl : "",
    mediaType: detectMediaType(raw.mediaType, cleanUrl),
    mediaUrl: cleanUrl,
  };
}

async function fetchPublicBanners() {
  try {
    const res = await apiRequest<{
      banners?: PublicPromoBanner[];
      banner?: PublicPromoBanner | null;
    }>("/api/promo-banner");

    const list = Array.isArray(res?.banners)
        ? res.banners
        : res?.banner
            ? [res.banner]
            : [];

    banners.value = list.map(normalizeItem);
    activeIndex.value = 0;
  } catch {
    banners.value = [];
  }
}

onMounted(() => {
  void fetchPublicBanners().then(() => {
    startAutoSlide();
  });
});

onUnmounted(() => {
  stopAutoSlide();
});
</script>

<style scoped>
.promo-carousel {
  margin-bottom: 14px;
}

.global-promo-banner {
  position: relative;
  min-height: 160px;
  border-radius: 16px;
  background: linear-gradient(125deg, #0f172a 0%, #1d4ed8 55%, #7c3aed 100%);
  background-size: cover;
  color: #ffffff;
  overflow: hidden;
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.22);
}

/* Logotip / afisha rasmlari qirqilmasdan to'liq ko'rinishi uchun */
.global-promo-banner.has-bg-media {
  position: relative;
  margin-top: 12px;
  border-radius: 16px;
  background: linear-gradient(125deg, #0f172a 0%, #1d4ed8 55%, #7c3aed 100%);
  color: #ffffff;
  overflow: hidden;
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.24);
  border: 1px solid rgba(255, 255, 255, 0.22);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  min-height: 350px;
  background-position: center;
  background-size: 100% 100%;
  background-repeat: no-repeat;

}

/* Matnlar (REKLAMA, sarlavha, tavsif) o'qilishi uchun chap tomonda yumshoq qoraytirish */
.global-promo-banner.has-bg-media .promo-overlay {
  background: linear-gradient(
      90deg,
      rgba(15, 23, 42, 0.72) 0%,
      rgba(15, 23, 42, 0.18) 38%,
      rgba(15, 23, 42, 0.05) 65%,
      rgba(15, 23, 42, 0.25) 100%
  );
}

.global-promo-banner.has-bg-media .promo-glow {
  display: none;
}

@media (max-width: 640px) {
  .global-promo-banner.has-bg-media {
    min-height: 230px;
  }
}

.promo-bg-video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 0;
  pointer-events: none;
}

.promo-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
      90deg,
      rgba(9, 13, 28, 0.75) 0%,
      rgba(15, 23, 42, 0.35) 55%,
      rgba(15, 23, 42, 0.55) 100%
  );
  z-index: 1;
  pointer-events: none;
}

.global-promo-banner:not(.has-bg-media) .promo-overlay {
  background: radial-gradient(circle at top right, rgba(255, 255, 255, 0.16), transparent 60%);
}

.promo-glow {
  position: absolute;
  width: 220px;
  height: 220px;
  right: -60px;
  top: -70px;
  border-radius: 999px;
  background: radial-gradient(circle, rgba(96, 165, 250, 0.38), transparent 70%);
  pointer-events: none;
  z-index: 1;
}

.promo-inner {
  position: relative;
  z-index: 2;
  padding: 18px 22px;
  min-height: inherit;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.promo-text {
  flex: 1;
  min-width: 220px;
}

.promo-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.3);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  margin-bottom: 6px;
}

.promo-title {
  display: block;
  font-size: 18px;
  font-weight: 800;
  line-height: 1.25;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.35);
}

.promo-desc {
  margin: 4px 0 0;
  font-size: 13px;
  line-height: 1.45;
  color: rgba(255, 255, 255, 0.94);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
}

.promo-btn {
  padding: 10px 16px;
  border-radius: 11px;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.25);
  transition: transform 0.2s ease, background-color 0.2s ease;
}

.promo-btn:hover {
  transform: translateY(-1px) scale(1.02);
  background: #eff6ff;
}

.promo-controls {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.promo-nav-btn {
  width: 28px;
  height: 28px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.4);
  background: #ffffff;
  color: #0f172a;
  font-weight: 700;
  cursor: pointer;
}

.promo-dots {
  display: flex;
  align-items: center;
  gap: 6px;
}

.promo-dot {
  width: 8px;
  height: 8px;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.5);
  cursor: pointer;
}

.promo-dot.active {
  width: 20px;
  background: #2563eb;
}

@media (max-width: 640px) {
  .global-promo-banner.has-bg-media {
    min-height: 190px;
  }

  .promo-inner {
    padding: 14px 16px;
    align-items: flex-start;
  }

  .promo-title {
    font-size: 16px;
  }

  .promo-btn {
    width: 100%;
    text-align: center;
  }
}
</style>