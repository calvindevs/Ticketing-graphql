<script setup lang="ts">
import { ref } from "vue";
import { useAuthStore } from "../../stores/auth";
import { useRouter } from "vue-router";

// inisialisasi
const auth = useAuthStore();
const router = useRouter();

const name = ref("");
const email = ref("");
const password = ref("");
const passwordConfirmation = ref("");
const error = ref<string | null>(null);
const loading = ref(false);

async function submit() {
  error.value = null;
  loading.value = true;

  try {
    await auth.register(
      name.value,
      email.value,
      password.value,
      passwordConfirmation.value,
    );
    await router.replace("/");
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Registrasi Gagal";
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <form @submit.prevent="submit">
    <label for="name">name</label>
    <input v-model="name" type="text" id="name" placeholder="Calvin" required />
    <label for="email">Email</label>
    <input
      v-model="email"
      type="email"
      id="email"
      placeholder="Email@email.com"
      required
    />
    <label for="password">Password</label>
    <input
      v-model="password"
      type="password"
      id="password"
      placeholder="********"
      required
    />
    <label for="confirm-password">Confirm Password</label>
    <input
      v-model="passwordConfirmation"
      type="password"
      id="confirm-password"
      placeholder="********"
      required
    />

    <button type="submit" :disabled="loading">
      {{ loading ? "memproses" : "masuk" }}
    </button>

    <p v-if="error">{{ error }}</p>
  </form>
</template>
