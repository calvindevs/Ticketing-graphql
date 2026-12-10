import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { apolloClient } from "../lib/apollo";
import { ME_QUERY } from "../graphql/me";
import { ensureCsrfCookie } from "../lib/csrf";
import { http } from "../lib/http";
import axios from "axios";

export type AuthRole = { id: string; code: string; name: string };
export type AuthDivision = { id: string; code: string; name: string };

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  emailVerifiedAt: string | null;
  isActive: boolean;
  role: AuthRole;
  division: AuthDivision | null;
};

export const useAuthStore = defineStore("auth", () => {
  const user = ref<AuthUser | null>(null);
  const initialized = ref(false);

  const isAuthenticated = computed(() => user.value !== null);
  const roleCode = computed(() => user.value?.role.code ?? null);

  async function fetchMe(): Promise<void> {
    try {
      const { data } = await apolloClient.query<{ me: AuthUser | null }>({
        query: ME_QUERY,
        fetchPolicy: "network-only",
      });

      user.value = data?.me ?? null;
    } catch {
      user.value = null;
    } finally {
      initialized.value = true;
    }
  }

  // * function login
  async function login(email: string, password: string): Promise<void> {
    await ensureCsrfCookie();

    try {
      await http.post("/login", { email, password });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 422) {
        throw new Error("Email atau Password salah");
      }

      throw new Error("Login gagal, coba lagi");
    }

    await fetchMe();
  }

  async function register(
    name: string,
    email: string,
    password: string,
    confirmPassword: string,
  ): Promise<void> {
    await ensureCsrfCookie();
    try {
      await http.post("/register", {
        name,
        email,
        password,
        password_confirmation: confirmPassword,
      });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 422) {
        throw new Error("Data Registrasi Tidak Valid");
      }

      throw new Error("Registrasi gagal, coba lagi");
    }

    await fetchMe();
  }

  // * function logout
  async function logout(): Promise<void> {
    await ensureCsrfCookie();
    await http.post("/logout");

    user.value = null;
    await apolloClient.clearStore();
  }

  return {
    user,
    initialized,
    isAuthenticated,
    roleCode,
    fetchMe,
    login,
    register,
    logout,
  };
});
