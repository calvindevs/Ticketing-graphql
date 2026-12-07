import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { apolloClient } from "../lib/apollo";
import { ME_QUERY } from "../graphql/me";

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
    } catch (error) {
      user.value = null;
    } finally {
      initialized.value = true;
    }
  }

  return { user, initialized, isAuthenticated, roleCode, fetchMe };
});
