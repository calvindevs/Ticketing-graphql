<script setup lang="ts">
import { router } from "../router";
import { useAuthStore } from "../stores/auth";

const auth = useAuthStore();

async function signOut() {
  await auth.logout();
  await router.replace({ name: "login" });
}
</script>

<template>
  <div>
    <h2>Name: {{ auth.user?.name }}</h2>
    <h2>rolecode: {{ String(auth.roleCode) }}</h2>
    <button @click="signOut()">logout</button>
  </div>
</template>
