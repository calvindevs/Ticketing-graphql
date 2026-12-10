<script setup lang="ts">
import AuthLayout from "../../layouts/AuthLayout.vue";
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
  <AuthLayout>
    <h1 class="text-2xl font-semibold text-ink">Sign Up</h1>
    <form @submit.prevent="submit" class="mt-6 space-y-6">
      <div>
        <label for="name" class="text-sm font-medium text-ink">Name</label>
        <input
          v-model="name"
          type="text"
          id="name"
          placeholder="Calvin"
          required
          class="mt-1 w-full rounded-xl border border-primary-soft bg-surface px-4 py-2 text-ink outline-none placeholder:text-ink/40 focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
      </div>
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
      <div>
        <label for="confirm-password" class="text-sm font-medium text-ink"
          >Confirm Password</label
        >
        <input
          v-model="passwordConfirmation"
          type="password"
          id="confirm-password"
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
        {{ loading ? "Memproses" : "Sign Up" }}
      </button>

      <p
        v-if="error"
        class="rounded-xl bg-primary-tint px-4 py-2 text-sm text-ink"
      >
        {{ error }}
      </p>

      <p class="mt-4 text-center text-sm text-gray-600">
        Sudah punya akun?
        <RouterLink to="/login" class="font-medium hover:underline">
          Masuk sekarang
        </RouterLink>
      </p>
    </form>
  </AuthLayout>
</template>
