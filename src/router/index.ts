import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "../stores/auth";
import AppLayout from "../layouts/AppLayout.vue";
import LoginView from "../views/LoginView.vue";
import DashboardView from "../views/DashboardView.vue";

const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: "/login", name: "login", component: LoginView, meta: { guestOnly: true } },
        {
            path: "/",
            component: AppLayout,
            meta: { requiresAuth: true },
            children: [
                { path: "", name: "dashboard", component: DashboardView },
                { path: "tasks", name: "tasks", component: () => import("../views/TasksView.vue") },
                {
                    path: "admin",
                    name: "admin",
                    component: () => import("../admin/AdminView.vue"),
                    meta: { requiresAuth: true, requiresAdmin: true },
                },
                {
                    path: "admin/stats-promo",
                    name: "admin-stats-promo",
                    component: () => import("../admin/AdminPaidStatsBanner.vue"),
                    meta: { requiresAuth: true, requiresAdmin: true },
                },
            ],
        },
    ],
});

router.beforeEach(async (to) => {
    const auth = useAuthStore();

    if (auth.state.token && !auth.state.user) {
        await auth.fetchMe();
    }

    if (to.meta.requiresAuth && !auth.state.token) {
        return { name: "login" };
    }

    if (to.meta.guestOnly && auth.state.token) {
        return { name: "dashboard" };
    }

    if (to.meta.requiresAdmin) {
        const role = String(auth.state.user?.role || "").toLowerCase();
        if (role !== "admin") {
            return { name: "dashboard" };
        }
    }

    return true;
});

export default router;