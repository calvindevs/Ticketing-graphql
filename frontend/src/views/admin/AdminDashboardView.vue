<script setup lang="ts">
import AppShell from "../../layouts/AppShell.vue";
import { router } from "../../router/index.ts";
import { useAuthStore } from "../../stores/auth.ts";

const auth = useAuthStore();

async function signOut() {
  await auth.logout();
  await router.replace({ name: "login" });
}
</script>

<template>
  <AppShell
    :title="'Dashboard Super Admin'"
    subtitle="Ringkasan aktivitas hari ini"
    :user-name="auth.user?.name ?? '-'"
    :role-code="String(auth.roleCode ?? '')"
    @logout="signOut"
  >
    <p>Ringkasan tiket hari ini</p>
  </AppShell>
</template>
