<script setup lang="ts">
// import kebutuhan
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "../../stores/auth";
import { ref } from "vue";

// inisialisasi
const auth = useAuthStore();
const route = useRoute();
const router = useRouter();

// buat state
const email = ref("");
const password = ref("");
const error = ref<string | null>(null);
const loading = ref(false);

// buat function submit untuk proses login
async function submit() {
  error.value = null;
  loading.value = true;

  try {
    await auth.login(email.value, password.value);
    const redirect = route.query.redirect;
    const target =
      typeof redirect === "string" && redirect.startsWith("/") ? redirect : "/";
    await router.replace(target);
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Login Gagal";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <form @submit.prevent="submit">
    <input
      v-model="email"
      type="email"
      placeholder="Email@email.com"
      required
    />
    <input v-model="password" type="password" placeholder="********" required />

    <button type="submit" :disabled="loading">
      {{ loading ? "Memproses..." : "Masuk" }}
    </button>

    <p v-if="error">{{ error }}</p>
  </form>
</template>
