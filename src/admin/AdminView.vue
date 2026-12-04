<template>
  <div class="admin-page">
    <!-- 1. Tariflar sozlamalari -->
    <div class="admin-card">
      <div class="admin-head">
        <div>
          <h2>Tariflar sozlamalari</h2>
          <p class="sub">
            FREE, PRO va ULTRA tariflarining limitlari, rasm hajmi, pauza va amal qilish muddatini boshqaring
          </p>
        </div>

        <div class="head-tools">
          <button
              type="button"
              class="btn-secondary"
              :disabled="tariffsLoading"
              @click="loadTariffs"
          >
            {{ tariffsLoading ? "Yuklanmoqda..." : "Yangilash" }}
          </button>
        </div>
      </div>

      <p v-if="tariffMsg" class="alert success">{{ tariffMsg }}</p>
      <p v-if="tariffErr" class="alert error">{{ tariffErr }}</p>

      <div class="tariff-grid">
        <div
            v-for="planKey in (['free', 'pro', 'ultra'] as const)"
            :key="planKey"
            class="tariff-box"
        >
          <div class="tariff-top">
            <span class="plan-badge" :class="`plan-${planKey}`">
              {{ planKey.toUpperCase() }}
            </span>
            <span class="tariff-title">{{ planTitle(planKey) }}</span>
          </div>

          <div class="tariff-fields">
            <label class="field-item">
              <span>Max manzillar (1 urinishda)</span>
              <input
                  v-model.number="tariffs[planKey].maxTargetsPerRun"
                  type="number"
                  min="1"
                  step="1"
              />
            </label>

            <label class="field-item">
              <span>Max rasmlar soni</span>
              <input
                  v-model.number="tariffs[planKey].maxImages"
                  type="number"
                  min="0"
                  step="1"
              />
            </label>

            <label class="field-item">
              <span>1 ta rasm max hajmi (MB)</span>
              <input
                  v-model.number="tariffs[planKey].maxImageSizeMb"
                  type="number"
                  min="0.5"
                  step="0.5"
              />
            </label>

            <label class="field-item">
              <span>Ketma-ket yuborish pauzasi (ms)</span>
              <input
                  v-model.number="tariffs[planKey].sendDelayMs"
                  type="number"
                  min="0"
                  step="100"
              />
            </label>

            <label class="field-item">
              <span>Cooldown / interval (sekund)</span>
              <input
                  v-model.number="tariffs[planKey].cooldownSec"
                  type="number"
                  min="1"
                  step="1"
              />
            </label>

            <label class="field-item">
              <span>Amal qilish muddati (kun)</span>
              <input
                  v-model.number="tariffs[planKey].durationDays"
                  type="number"
                  min="1"
                  step="1"
              />
            </label>
          </div>

          <button
              type="button"
              class="btn-primary"
              :disabled="savingPlan === planKey"
              @click="saveTariff(planKey)"
          >
            {{ savingPlan === planKey ? "Saqlanmoqda..." : `${planKey.toUpperCase()} ni saqlash` }}
          </button>
        </div>
      </div>
    </div>

    <!-- 2. Foydalanuvchilar tariflari va boshqaruvi -->
    <div class="admin-card">
      <div class="admin-head">
        <div>
          <h2>Foydalanuvchilar tariflari</h2>
          <p class="sub">Foydalanuvchilarning obuna tarifini (FREE, PRO, ULTRA) boshqaring yoki foydalanuvchini o'chiring</p>
        </div>

        <div class="head-tools">
          <input
              v-model.trim="searchQuery"
              type="text"
              class="search-input"
              placeholder="Email yoki ism bo'yicha qidirish..."
          />
          <span class="count-pill">{{ filteredUsers.length }} ta foydalanuvchi</span>
          <button
              type="button"
              class="btn-secondary"
              :disabled="loading"
              @click="loadUsers"
          >
            {{ loading ? "Yuklanmoqda..." : "Yangilash" }}
          </button>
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
            <th class="th-right">Boshqarish</th>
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
              <div class="action-group">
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

                <button
                    type="button"
                    class="btn-danger-outline"
                    :disabled="savingId === String(u._id || u.id) || normalizePlan(u.plan) === 'free'"
                    @click="deleteUserPlan(String(u._id || u.id), u.email || u.name || 'foydalanuvchi')"
                >
                  Tarifni o'chirish
                </button>

                <button
                    type="button"
                    class="btn-danger-solid"
                    :disabled="savingId === String(u._id || u.id)"
                    @click="deleteUserAccount(String(u._id || u.id), u.email || u.name || 'foydalanuvchi')"
                >
                  {{ savingId === String(u._id || u.id) ? "..." : "O'chirish" }}
                </button>
              </div>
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
import { computed, onMounted, reactive, ref } from "vue";
import { apiRequest } from "../api/http";

type PlanKey = "free" | "pro" | "ultra";

interface AdminUser {
  _id?: string;
  id?: string;
  email?: string;
  username?: string;
  name?: string;
  role?: string;
  plan?: string;
}

interface TariffFormState {
  maxTargetsPerRun: number;
  maxImages: number;
  maxImageSizeMb: number;
  sendDelayMs: number;
  cooldownSec: number;
  durationDays: number;
}

const users = ref<AdminUser[]>([]);
const loading = ref(false);
const savingId = ref<string | null>(null);
const searchQuery = ref("");
const msg = ref("");
const errMsg = ref("");

const tariffsLoading = ref(false);
const savingPlan = ref<PlanKey | null>(null);
const tariffMsg = ref("");
const tariffErr = ref("");

const tariffs = reactive<Record<PlanKey, TariffFormState>>({
  free: {
    maxTargetsPerRun: 1,
    maxImages: 1,
    maxImageSizeMb: 5,
    sendDelayMs: 3000,
    cooldownSec: 7200,
    durationDays: 3,
  },
  pro: {
    maxTargetsPerRun: 10,
    maxImages: 5,
    maxImageSizeMb: 10,
    sendDelayMs: 2000,
    cooldownSec: 3600,
    durationDays: 30,
  },
  ultra: {
    maxTargetsPerRun: 25,
    maxImages: 25,
    maxImageSizeMb: 25,
    sendDelayMs: 1500,
    cooldownSec: 60,
    durationDays: 30,
  },
});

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

function planTitle(plan: PlanKey): string {
  if (plan === "pro") return "Pro tarif";
  if (plan === "ultra") return "Ultra tarif";
  return "Bepul tarif";
}

function normalizePlan(p?: string): PlanKey {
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

async function loadTariffs() {
  tariffsLoading.value = true;
  tariffErr.value = "";
  try {
    const res = await apiRequest<any>("/api/admin/tariffs");
    const list = Array.isArray(res?.tariffs) ? res.tariffs : [];
    for (const item of list) {
      const key = String(item?.plan || "").toLowerCase() as PlanKey;
      if (key === "free" || key === "pro" || key === "ultra") {
        tariffs[key] = {
          maxTargetsPerRun: Number(item.maxTargetsPerRun ?? tariffs[key].maxTargetsPerRun),
          maxImages: Number(item.maxImages ?? tariffs[key].maxImages),
          maxImageSizeMb: Number(item.maxImageSizeMb ?? tariffs[key].maxImageSizeMb),
          sendDelayMs: Number(item.sendDelayMs ?? tariffs[key].sendDelayMs),
          cooldownSec: Number(
              item.cooldownSec ??
              Math.round((Number(item.cooldownMs ?? tariffs[key].cooldownSec * 1000)) / 1000)
          ),
          durationDays: Number(item.durationDays ?? tariffs[key].durationDays),
        };
      }
    }
  } catch (e: any) {
    tariffErr.value = e?.message || "Tariflarni yuklashda xato";
  } finally {
    tariffsLoading.value = false;
  }
}

async function saveTariff(plan: PlanKey) {
  savingPlan.value = plan;
  tariffMsg.value = "";
  tariffErr.value = "";

  const current = tariffs[plan];
  try {
    const res = await apiRequest<any>(`/api/admin/tariffs/${plan}`, {
      method: "PUT",
      body: JSON.stringify({
        maxTargetsPerRun: Number(current.maxTargetsPerRun),
        maxImages: Number(current.maxImages),
        maxImageSizeMb: Number(current.maxImageSizeMb),
        sendDelayMs: Number(current.sendDelayMs),
        cooldownSec: Number(current.cooldownSec),
        durationDays: Number(current.durationDays),
      }),
    });

    tariffMsg.value =
        res?.message || `${plan.toUpperCase()} tarif sozlamalari saqlandi.`;
    await loadTariffs();
  } catch (e: any) {
    tariffErr.value = e?.message || "Tarifni saqlashda xato";
  } finally {
    savingPlan.value = null;
  }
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

async function deleteUserPlan(userId: string, label: string) {
  const confirmed = window.confirm(
      `"${label}" foydalanuvchisining tarifini o'chirib, FREE holatiga qaytarmoqchimisiz?`
  );
  if (!confirmed) return;

  savingId.value = userId;
  msg.value = "";
  errMsg.value = "";
  try {
    const res = await apiRequest<any>(`/api/admin/users/${userId}/plan`, {
      method: "DELETE",
    });
    const target = users.value.find((x) => String(x._id || x.id) === userId);
    if (target) target.plan = "free";
    msg.value = res?.message || `"${label}" tarifi o'chirildi va FREE holatiga qaytarildi.`;
  } catch (e: any) {
    errMsg.value = e?.message || "Tarifni o'chirishda xato";
  } finally {
    savingId.value = null;
  }
}

async function deleteUserAccount(userId: string, label: string) {
  const confirmed = window.confirm(
      `DIQQAT! "${label}" foydalanuvchisini bazadan butunlay o'chirmoqchimisiz? Bu amalni ortga qaytarib bo'lmaydi.`
  );
  if (!confirmed) return;

  savingId.value = userId;
  msg.value = "";
  errMsg.value = "";
  try {
    const res = await apiRequest<any>(`/api/admin/users/${userId}`, {
      method: "DELETE",
    });
    users.value = users.value.filter((x) => String(x._id || x.id) !== userId);
    msg.value = res?.message || `"${label}" foydalanuvchisi bazadan o'chirildi.`;
  } catch (e: any) {
    errMsg.value = e?.message || "Foydalanuvchini o'chirishda xato";
  } finally {
    savingId.value = null;
  }
}

onMounted(() => {
  void loadTariffs();
  void loadUsers();
});
</script>

<style scoped>
.admin-page {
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

.tariff-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
}

.tariff-box {
  min-width: 0;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 16px;
  background: #f8fafc;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tariff-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tariff-title {
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
}

.tariff-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  align-items: end;
}

.field-item {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #475569;
  font-weight: 500;
}

.field-item span {
  line-height: 1.3;
}

.field-item input {
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 7px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  background: #ffffff;
  color: #0f172a;
  font-size: 13px;
  font-weight: 600;
  outline: none;
}

.field-item input:focus {
  border-color: #2563eb;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.btn-primary {
  padding: 9px 14px;
  border: none;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, opacity 0.15s ease;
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

.btn-secondary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.action-group {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.btn-danger-outline {
  padding: 7px 11px;
  border: 1px solid #fecaca;
  border-radius: 9px;
  background: #fef2f2;
  color: #dc2626;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
}

.btn-danger-outline:hover:not(:disabled) {
  background: #fee2e2;
  border-color: #f87171;
}

.btn-danger-outline:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn-danger-solid {
  padding: 7px 11px;
  border: 1px solid #dc2626;
  border-radius: 9px;
  background: #dc2626;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.15s ease, opacity 0.15s ease;
}

.btn-danger-solid:hover:not(:disabled) {
  background: #b91c1c;
}

.btn-danger-solid:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.search-input {
  width: 240px;
  max-width: 100%;
  box-sizing: border-box;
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

@media (max-width: 520px) {
  .tariff-fields {
    grid-template-columns: 1fr;
  }
}
</style>