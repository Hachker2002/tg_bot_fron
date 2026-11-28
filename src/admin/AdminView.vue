<template>
  <div class="admin-page">
    <div class="admin-card">
      <div class="admin-head">
        <div>
          <h2>Foydalanuvchilar tariflari</h2>
          <p class="sub">Foydalanuvchilarning obuna tarifini (FREE, PRO, ULTRA) boshqaring</p>
        </div>

        <div class="head-tools">
          <input
              v-model.trim="searchQuery"
              type="text"
              class="search-input"
              placeholder="Email yoki ism bo'yicha qidirish..."
          />
          <span class="count-pill">{{ filteredUsers.length }} ta foydalanuvchi</span>
        </div>
      </div>

      <p v-if="msg" class="alert success">{{ msg }}</p>
      <p v-if="errMsg" class="alert error">{{ errMsg }}</p>

      <div v-if="loading" class="empty-box">Foydalanuvchilar yuklanmoqda...</div>

      <div v-else-if="filteredUsers.length > 0" class="table-wrap">
        <table class="users-table">
          <thead>
          <tr>
            <th>Foydalanuvchi</th>
            <th>Rol</th>
            <th>Joriy tarif</th>
            <th class="th-right">Tarifni o'zgartirish</th>
          </tr>
          </thead>
          <tbody>
          <tr v-for="u in filteredUsers" :key="u._id || u.id">
            <td>
              <div class="user-cell">
                <span class="avatar">{{ avatarLetter(u) }}</span>
                <div class="user-meta">
                  <span class="user-primary">{{ u.email || u.username || u.name || u._id }}</span>
                  <span v-if="u.name && u.email" class="user-secondary">{{ u.name }}</span>
                </div>
              </div>
            </td>
            <td>
              <span class="role-badge">{{ formatRole(u.role) }}</span>
            </td>
            <td>
                <span class="plan-badge" :class="`plan-${normalizePlan(u.plan)}`">
                  {{ normalizePlan(u.plan).toUpperCase() }}
                </span>
            </td>
            <td class="td-right">
              <select
                  class="plan-select"
                  :value="normalizePlan(u.plan)"
                  :disabled="savingId === String(u._id || u.id)"
                  @change="onPlanChange(String(u._id || u.id), ($event.target as HTMLSelectElement).value)"
              >
                <option value="free">FREE</option>
                <option value="pro">PRO</option>
                <option value="ultra">ULTRA</option>
              </select>
            </td>
          </tr>
          </tbody>
        </table>
      </div>

      <div v-else-if="!errMsg" class="empty-box">
        {{ searchQuery ? `"${searchQuery}" bo'yicha foydalanuvchi topilmadi.` : "Boshqa foydalanuvchilar topilmadi." }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { apiRequest } from "../api/http";

interface AdminUser {
  _id?: string;
  id?: string;
  email?: string;
  username?: string;
  name?: string;
  role?: string;
  plan?: string;
}

const users = ref<AdminUser[]>([]);
const loading = ref(false);
const savingId = ref<string | null>(null);
const searchQuery = ref("");
const msg = ref("");
const errMsg = ref("");

const filteredUsers = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  return users.value.filter((u) => {
    const isAdminUser = String(u.role || "").toLowerCase() === "admin";
    if (isAdminUser) return false;

    if (!q) return true;
    const hay = `${u.email || ""} ${u.username || ""} ${u.name || ""}`.toLowerCase();
    return hay.includes(q);
  });
});

function normalizePlan(p?: string): "free" | "pro" | "ultra" {
  const v = String(p || "free").toLowerCase();
  if (v === "pro") return "pro";
  if (v === "ultra" || v === "vip") return "ultra";
  return "free";
}

function formatRole(role?: string): string {
  const r = String(role || "user").toLowerCase();
  if (r === "user" || r === "foydalanuvchi") return "Foydalanuvchi";
  return role || "Foydalanuvchi";
}

function avatarLetter(u: AdminUser): string {
  const label = (u.name || u.email || u.username || "U").trim();
  return label.charAt(0).toUpperCase() || "U";
}

async function loadUsers() {
  loading.value = true;
  errMsg.value = "";
  try {
    const res = await apiRequest<any>("/api/admin/users");
    users.value = Array.isArray(res) ? res : res?.users || res?.data || [];
  } catch (e: any) {
    errMsg.value = e?.message || "Foydalanuvchilarni yuklashda xato";
  } finally {
    loading.value = false;
  }
}

async function onPlanChange(userId: string, newPlan: string) {
  savingId.value = userId;
  msg.value = "";
  errMsg.value = "";
  try {
    await apiRequest(`/api/admin/users/${userId}/plan`, {
      method: "PATCH",
      body: JSON.stringify({ plan: newPlan }),
    });
    const target = users.value.find((x) => String(x._id || x.id) === userId);
    if (target) target.plan = newPlan;
    msg.value = `Foydalanuvchi tarifi "${newPlan.toUpperCase()}" ga yangilandi.`;
  } catch (e: any) {
    errMsg.value = e?.message || "Tarifni o'zgartirishda xato";
  } finally {
    savingId.value = null;
  }
}

onMounted(() => {
  void loadUsers();
});
</script>

<style scoped>
.admin-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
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

.search-input {
  width: 240px;
  max-width: 100%;
  padding: 8px 12px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  font-size: 13px;
  color: #111827;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.search-input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.count-pill {
  background: #f1f5f9;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  padding: 6px 12px;
  border-radius: 999px;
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

.table-wrap {
  width: 100%;
  overflow-x: auto;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
}

.users-table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 14px;
}

.users-table thead {
  background: #f8fafc;
  border-bottom: 1px solid #e5e7eb;
}

.users-table th {
  padding: 12px 16px;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  color: #475569;
  white-space: nowrap;
}

.users-table td {
  padding: 13px 16px;
  border-bottom: 1px solid #f1f5f9;
  color: #1e293b;
  vertical-align: middle;
}

.users-table tbody tr:last-child td {
  border-bottom: none;
}

.users-table tbody tr:hover {
  background: #f8fafc;
}

.th-right,
.td-right {
  text-align: right;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.avatar {
  width: 34px;
  height: 34px;
  border-radius: 999px;
  background: #dbeafe;
  color: #1d4ed8;
  font-weight: 700;
  font-size: 13px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.user-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.user-primary {
  font-weight: 600;
  color: #0f172a;
  word-break: break-all;
}

.user-secondary {
  font-size: 12px;
  color: #64748b;
}

.role-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: #f1f5f9;
  color: #334155;
  white-space: nowrap;
}

.plan-badge {
  display: inline-block;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  white-space: nowrap;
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

.plan-select {
  padding: 7px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.plan-select:hover:not(:disabled) {
  border-color: #2563eb;
}

.plan-select:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.plan-select:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.empty-box {
  padding: 28px 16px;
  text-align: center;
  color: #64748b;
  font-size: 14px;
  background: #f8fafc;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
}
</style>