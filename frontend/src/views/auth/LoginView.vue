<script setup lang="ts">
// import kebutuhan
import AuthLayout from "../../layouts/AuthLayout.vue";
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
  <AuthLayout>
    <h1 class="text-lg font-semibold text-ink">Sign In</h1>
    <p class="mt-1 text-xs text-ink/60">Gunakan akun sekolah Anda.</p>
    <p
      v-if="error"
      class="rounded-lg bg-red-300 mt-4 px-3 py-1.5 text-xs text-red-800"
    >
      {{ error }}
    </p>
    <form @submit.prevent="submit" class="mt-4 space-y-3">
      <div>
        <label for="email" class="text-xs font-medium text-ink">Email</label>
        <input
          v-model="email"
          type="email"
          id="email"
          placeholder="Email@email.com"
          required
          class="mt-1 w-full rounded-lg border border-primary-soft bg-surface px-3 py-1.5 text-xs text-ink outline-none placeholder:text-ink/40 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>
      <div>
        <label for="password" class="text-xs font-medium text-ink"
          >Password</label
        >
        <input
          v-model="password"
          type="password"
          id="password"
          placeholder="********"
          required
          class="mt-1 w-full rounded-lg border border-primary-soft bg-surface px-3 py-1.5 text-xs text-ink outline-none placeholder:text-ink/40 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>
      <button
        type="submit"
        :disabled="loading"
        class="w-full rounded-xl bg-primary px-3 py-2 font-semibold text-xs mt-2 text-surface transition hover:bg-primary-hover disabled:opacity-60"
      >
        {{ loading ? "Memproses..." : "Sign In" }}
      </button>

      <p class="mt-1 text-center text-xs text-gray-600">
        Belum punya akun?
        <RouterLink to="/register" class="font-medium hover:underline">
          Daftar sekarang
        </RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>
