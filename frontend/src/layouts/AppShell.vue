<script setup lang="ts">
import { RouterLink } from "vue-router";

defineProps<{
  title: string;
  subtitle?: string;
  userName: string;
  roleCode: string;
}>();

const emit = defineEmits<{ logout: [] }>();

const menuByRole: Record<string, { label: string; to: string }[]> = {
  SUPER_ADMIN: [{ label: "Dashboard", to: "/admin/dashboard" }],
  TECHNICIAN: [{ label: "Dashboard", to: "/technician/dashboard" }],
  REQUESTER: [{ label: "Dashboard", to: "/requester/dashboard" }],
};
</script>

<template>
  <div class="flex min-h-screen bg-canvas text-ink">
    <aside class="flex w-56 shrink-0 flex-col bg-ink text-surface p-4">
      <!-- logo dan judul -->
      <div class="flex items-center gap-3 px-2 py-3">
        <div
          class="flex h-7 w-7 items-center justify-center rounded-lg bg-surface text-ink font-bold"
        >
          T
        </div>
        <h2 class="text-base font-semibold tracking-tight">
          Ticketing Support
        </h2>
      </div>
      <!-- menu -->
      <nav class="mt-6 flex-1 space-y-1">
        <RouterLink
          v-for="menu in menuByRole[roleCode] ?? []"
          :key="menu.to"
          :to="menu.to"
          active-class="bg-primary text-surface"
          class="block rounded-xl px-4 py-2 text-base font-medium text-surface/90 hover:bg-primary-hover hover:text-surface"
        >
          <span>{{ menu.label }}</span>
        </RouterLink>
      </nav>
      <div class="mt-auto border-t border-white/10 pt-4">
        <div
          class="flex items-center justify-between gap-2 rounded-lg bg-white/5 p-2.5"
        >
          <div class="flex items-center gap-2.5 overflow-hidden">
            <div
              class="flex h-8 w-8 shrink-0 rounded-full bg-white/20 items-center font-bold justify-center"
            >
              {{ userName.charAt(0) }}
            </div>
            <div class="truncate text-xs">
              <p class="truncate font-medium">{{ userName }}</p>
              <p class="truncate opacity-60">{{ roleCode }}</p>
            </div>
          </div>

          <button
            @click="emit('logout')"
            type="button"
            title="Logout"
            class="rounded-md p-1.5 opacity-75 hover:bg-white/10 hover:opacity-100 text-red-600"
          >
            <!-- Ikon Logout (SVG) -->
            <svg
              class="h-4 w-4"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
          </button>
        </div>
      </div>
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex items-center justify-between bg-surface px-4 py-2">
        <div>
          <h1 class="text-lg font-semibold text-ink">{{ title }}</h1>
          <p v-if="subtitle" class="text-xs text-ink/60">{{ subtitle }}</p>
        </div>
        <span
          class="rounded-lg bg-primary-tint px-3 py-1 text-xs font-medium text-primary"
        >
          {{ roleCode }}
        </span>
      </header>

      <main class="flex-1 p-6">
        <slot />
      </main>
    </div>
  </div>
</template>
