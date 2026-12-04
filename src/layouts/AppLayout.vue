<template>
  <div class="layout">
    <!-- Mobil fon qorayishi -->
    <div v-if="menuOpen" class="backdrop" @click="menuOpen = false"></div>

    <aside class="sidebar" :class="{ open: menuOpen }">
      <div class="sidebar-header">
        <div class="brand">TG Poster SaaS</div>
        <button class="close-btn" @click="menuOpen = false" aria-label="Yopish">✕</button>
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
            <span class="badge plan">{{ auth.state.user.plan }}</span>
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
import { ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
const router = useRouter();
const menuOpen = ref(false);

function closeMobileMenu() {
  menuOpen.value = false;
}

function handleLogout() {
  auth.logout();
  router.push("/login");
}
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

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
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
}

.mobile-title {
  display: none;
  font-weight: 700;
  font-size: 16px;
}

.right-top {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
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

/* TELEFON VA PLANSHET UCHUN */
@media (max-width: 768px) {
  .menu-btn,
  .close-btn,
  .mobile-title {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .user-email {
    display: none;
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

  .role {
    display: none;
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