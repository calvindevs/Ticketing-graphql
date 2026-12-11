import { createRouter, createWebHistory } from "vue-router";
import DashboardView from "../views/DashboardView.vue";
import LoginView from "../views/auth/LoginView.vue";
import { useAuthStore } from "../stores/auth.ts";
import RegisterView from "../views/auth/RegisterView.vue";
import AdminDashboardView from "../views/admin/AdminDashboardView.vue";
import ForbiddenView from "../views/ForbiddenView.vue";
import TechnicianDashboardView from "../views/technician/TechnicianDashboardView.vue";
import RequesterDashboardView from "../views/requester/RequesterDashboardView.vue";

const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN: "admin-dashboard",
  TECHNICIAN: "technician-dashboard",
  REQUESTER: "requester-dashboard",
};

function homeRouteForRole(roleCode: string | null): string | null {
  if (!roleCode) {
    return null;
  }

  return ROLE_HOME[roleCode] ?? null;
}

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "dashboard",
      component: DashboardView,
      meta: { requiresAuth: true },
    },
    {
      path: "/login",
      name: "login",
      component: LoginView,
    },
    {
      path: "/register",
      name: "register",
      component: RegisterView,
    },
    {
      path: "/forbidden",
      name: "forbidden",
      component: ForbiddenView,
    },
    {
      path: "/admin/dashboard",
      name: "admin-dashboard",
      component: AdminDashboardView,
      meta: { requiresAuth: true, roles: ["SUPER_ADMIN"] },
    },
    {
      path: "/technician/dashboard",
      name: "technician-dashboard",
      component: TechnicianDashboardView,
      meta: { requiresAuth: true, roles: ["TECHNICIAN"] },
    },
    {
      path: "/requester/dashboard",
      name: "requester-dashboard",
      component: RequesterDashboardView,
      meta: { requiresAuth: true, roles: ["REQUESTER"] },
    },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();

  if (!auth.initialized) {
    await auth.fetchMe();
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: "login", query: { redirect: to.fullPath } };
  }

  if ((to.name === "login" || to.name === "register" || to.name === 'dashboard') && auth.isAuthenticated) {
    const target = homeRouteForRole(auth.roleCode);
    return target ? { name: target } : { name: "forbidden" };
  }

  const allowed = to.meta.roles as string[] | undefined;
  if (allowed && (!auth.roleCode || !allowed.includes(auth.roleCode))) {
    const target = homeRouteForRole(auth.roleCode);
    if (target && to.name !== target) {
      return { name: target };
    }

    return { name: "forbidden" };
  }
  return true;
});
