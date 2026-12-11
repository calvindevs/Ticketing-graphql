<script setup lang="ts">
import AppShell from "../layouts/AppShell.vue";
import { router } from "../router";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();

async function signOut() {
  await auth.logout();
  await router.replace({ name: "login" });
}
</script>

<template>
  <AppShell
    :title="`Halo, ${auth.user?.name ?? 'Pengguna'}`"
    subtitle="Ringkasan aktivitas hari ini"
    :user-name="auth.user?.name ?? '-'"
    :role-code="String(auth.roleCode ?? '')"
    @logout="signOut"
  >
    <p>konten dashboard</p>
  </AppShell>
</template>
