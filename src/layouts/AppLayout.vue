<template>
  <div class="layout">
    <!-- Mobil fon qorayishi -->
    <div v-if="menuOpen" class="backdrop" @click="menuOpen = false"></div>

    <aside class="sidebar" :class="{ open: menuOpen }">
      <div class="sidebar-top">
        <div class="sidebar-header">
          <div class="brand">TG Poster SaaS</div>
          <button class="close-btn" @click="menuOpen = false" aria-label="Yopish">✕</button>
        </div>
      </div>

      <nav class="nav" @click="closeMobileMenu">
        <router-link to="/" class="nav-item">Boshqaruv paneli</router-link>
        <router-link to="/tasks" class="nav-item">E'lonlar</router-link>
        <!-- <router-link to="/telegram" class="nav-item">Telegram ulash</router-link> -->
        <router-link
            v-if="auth.state.user?.role === 'admin'"
            to="/admin"
            class="nav-item"
        >
          Admin panel
        </router-link>
        <router-link
            v-if="auth.state.user?.role === 'admin'"
            to="/admin/stats-promo"
            class="nav-item"
        >
          Statistika va reklama
        </router-link>
      </nav>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <div class="left-top">
          <button class="menu-btn" @click="menuOpen = true" aria-label="Menyu">☰</button>
          <span class="mobile-title">TG Poster</span>
        </div>

        <div class="right-top">
          <div class="user-meta" v-if="auth.state.user">
            <span class="user-email">{{ auth.state.user.email }}</span>
            <span class="badge role">{{ auth.state.user.role }}</span>

            <!-- Tarif muddati eslatmasi (Desktop + Mobil) -->
            <div
                class="plan-timer-box"
                :class="planStatusClass"
                :title="isPlanExpired ? 'Tarif tugadi, boshqa sotvoling' : formattedExpireDate"
            >
              <span class="plan-timer-label">Tarif:</span>
              <span class="plan-timer-value">{{ planRemainingText }}</span>
              <span v-if="formattedExpireDate" class="plan-timer-date">
                ({{ formattedExpireDate }})
              </span>
            </div>

            <span class="badge plan">{{ auth.state.user.plan || "free" }}</span>
          </div>
          <button class="btn-logout" @click="handleLogout">Chiqish</button>
        </div>
      </header>

      <main class="content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const router = useRouter();
const menuOpen = ref(false);
const nowTick = ref(Date.now());

let clockTimer: ReturnType<typeof setInterval> | null = null;

function closeMobileMenu() {
  menuOpen.value = false;
}

function handleLogout() {
  auth.logout();
  router.push("/login");
}

function resolvePlanExpireRaw(): unknown {
  const u = auth.state.user as Record<string, unknown> | null;
  if (!u) return null;
  return (
      u.planExpiresAt ??
      u.expiresAt ??
      u.subscriptionExpiresAt ??
      u.plan_expires_at ??
      u.expires_at ??
      null
  );
}

const expireDateObj = computed<Date | null>(() => {
  const raw = resolvePlanExpireRaw();
  if (!raw) return null;
  const d = new Date(String(raw));
  return Number.isNaN(d.getTime()) ? null : d;
});

const formattedExpireDate = computed(() => {
  if (!expireDateObj.value) return "";
  return expireDateObj.value.toLocaleString("uz-UZ", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
});

const diffMs = computed<number | null>(() => {
  if (!expireDateObj.value) return null;
  return expireDateObj.value.getTime() - nowTick.value;
});

const isPlanExpired = computed<boolean>(() => {
  return diffMs.value !== null && diffMs.value <= 0;
});

const planRemainingText = computed(() => {
  if (diffMs.value === null || !formattedExpireDate.value) {
    return "Muddat ko‘rsatilmagan";
  }

  if (diffMs.value <= 0) {
    return `Tugagan: ${formattedExpireDate.value}`;
  }

  return `Tugash: ${formattedExpireDate.value}`;
});

const planStatusClass = computed(() => {
  if (diffMs.value === null) return "is-neutral";
  if (diffMs.value <= 0) return "is-expired";
  const daysLeft = diffMs.value / (1000 * 60 * 60 * 24);
  if (daysLeft <= 3) return "is-warning";
  return "is-active";
});

async function refreshUserProfile() {
  const anyAuth = auth as any;
  if (typeof anyAuth.fetchMe === "function") {
    try {
      await anyAuth.fetchMe();
    } catch {
      // ignore
    }
  }
}

onMounted(async () => {
  await refreshUserProfile();
  nowTick.value = Date.now();
  clockTimer = setInterval(() => {
    nowTick.value = Date.now();
  }, 60_000);
});

onUnmounted(() => {
  if (clockTimer) {
    clearInterval(clockTimer);
    clockTimer = null;
  }
});
</script>

<style scoped>
.layout {
  display: flex;
  min-height: 100dvh;
}

.sidebar {
  width: 240px;
  background: #111827;
  color: #f9fafb;
  padding: 20px 16px;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.sidebar-top {
  margin-bottom: 20px;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.brand {
  font-weight: 700;
  font-size: 18px;
}

.close-btn,
.menu-btn {
  display: none;
  background: transparent;
  border: 1px solid #374151;
  color: inherit;
  border-radius: 8px;
  padding: 6px 12px;
  cursor: pointer;
}

.menu-btn {
  border-color: #d1d5db;
  color: #111827;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-item {
  color: #d1d5db;
  text-decoration: none;
  padding: 11px 14px;
  border-radius: 8px;
  font-size: 15px;
}

.nav-item.router-link-exact-active {
  background: #2563eb;
  color: #fff;
  font-weight: 600;
}

.main-area {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  background: #fff;
  padding: 10px 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  border-bottom: 1px solid #e5e7eb;
}

.left-top {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.mobile-title {
  display: none;
  font-weight: 700;
  font-size: 16px;
}

.right-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
  min-width: 0;
}

.user-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.user-email {
  font-size: 14px;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-timer-box {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #0f172a;
  font-size: 12px;
  line-height: 1.2;
  white-space: nowrap;
}

.plan-timer-box.is-active {
  border-color: #86efac;
  background: #f0fdf4;
  color: #166534;
}

.plan-timer-box.is-warning {
  border-color: #fcd34d;
  background: #fffbeb;
  color: #92400e;
}

.plan-timer-box.is-expired {
  border-color: #fca5a5;
  background: #fef2f2;
  color: #991b1b;
}

.plan-timer-label {
  font-weight: 600;
  opacity: 0.85;
}

.plan-timer-value {
  font-weight: 700;
}

.plan-timer-date {
  font-size: 11px;
  opacity: 0.8;
}

.badge {
  padding: 3px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
}

.badge.role {
  background: #dbeafe;
  color: #1d4ed8;
}

.badge.plan {
  background: #dcfce7;
  color: #15803d;
}

.btn-logout {
  padding: 6px 12px;
  border: 1px solid #d1d5db;
  background: #fff;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  flex-shrink: 0;
}

.content {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 16px;
  box-sizing: border-box;
}

.backdrop {
  display: none;
}

@media (max-width: 768px) {
  .menu-btn,
  .close-btn,
  .mobile-title {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .user-email,
  .role,
  .plan-timer-label,
  .plan-timer-date,
  .badge.plan {
    display: none;
  }

  .topbar {
    padding: 8px 10px;
    gap: 6px;
  }

  .right-top {
    gap: 6px;
  }

  .user-meta {
    flex-wrap: nowrap;
    gap: 4px;
  }

  .plan-timer-box {
    padding: 4px 8px;
    font-size: 11px;
  }

  .btn-logout {
    padding: 5px 8px;
    font-size: 12px;
  }

  .sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 30;
    transform: translateX(-100%);
    transition: transform 0.22s ease;
  }

  .sidebar.open {
    transform: translateX(0);
  }

  .backdrop {
    display: block;
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    z-index: 20;
  }
}
</style>