<template>
  <div class="dashboard" v-if="auth.state.user">
    <h2>Dashboard</h2>

    <div class="grid">
      <div class="box">
        <div class="label">Foydalanuvchi</div>
        <div class="val">{{ auth.state.user.name || auth.state.user.email }}</div>
      </div>

      <div class="box">
        <div class="label">Rol (Role)</div>
        <div class="val">{{ auth.state.user.role }}</div>
      </div>

      <div class="box">
        <div class="label">Joriy tarif (Plan)</div>
        <div class="val">{{ auth.state.user.plan }}</div>
      </div>

      <div class="box">
        <div class="label">Tarif tugash vaqti</div>
        <div class="val">
          {{ auth.state.user.planExpiresAt ? new Date(auth.state.user.planExpiresAt).toLocaleString() : "Cheklanmagan / Free" }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();
</script>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 16px; }
.box { background: #fff; padding: 18px; border-radius: 8px; border: 1px solid #e5e7eb; }
.label { font-size: 13px; color: #6b7280; }
.val { font-size: 18px; font-weight: 700; margin-top: 6px; }
</style>