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
    <h1 class="text-2xl font-semibold text-ink">Sign In</h1>
    <p class="mt-1 text-sm text-ink/60">Gunakan akun sekolah Anda.</p>
    <form @submit.prevent="submit" class="mt-6 space-y-6">
      <div>
        <label for="email" class="text-sm font-medium text-ink">Email</label>
        <input
          v-model="email"
          type="email"
          id="email"
          placeholder="Email@email.com"
          required
          class="mt-1 w-full rounded-xl border border-primary-soft bg-surface px-4 py-2 text-ink outline-none placeholder:text-ink/40 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>
      <div>
        <label for="password" class="text-sm font-medium text-ink"
          >Password</label
        >
        <input
          v-model="password"
          type="password"
          id="password"
          placeholder="********"
          required
          class="mt-1 w-full rounded-xl border border-primary-soft bg-surface px-4 py-2 text-ink outline-none placeholder:text-ink/40 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>
      <button
        type="submit"
        :disabled="loading"
        class="w-full rounded-xl bg-primary px-4 py-2 font-semibold text-surface transition hover:bg-primary-hover disabled:opacity-60"
      >
        {{ loading ? "Memproses..." : "Sign In" }}
      </button>

      <p
        v-if="error"
        class="rounded-xl bg-primary-tint px-4 py-2 text-sm text-ink"
      >
        {{ error }}
      </p>

      <p class="mt-4 text-center text-sm text-gray-600">
        Belum punya akun?
        <RouterLink
          to="/register"
          class="font-medium hover:underline"
        >
          Daftar sekarang
        </RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>
