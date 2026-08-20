<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { strings } from '../strings';
import { login } from '../auth/session';

const router = useRouter();
const username = ref('');
const password = ref('');
const error = ref(false);

async function onSubmit(): Promise<void> {
  error.value = false;
  try {
    await login(username.value, password.value);
    router.push({ name: 'today' });
  } catch {
    error.value = true;
  }
}
</script>

<template>
  <div class="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
    <h1 class="mb-6 text-xl font-semibold text-slate-900">{{ strings.login.title }}</h1>
    <form class="flex flex-col gap-4" autocomplete="on" @submit.prevent="onSubmit">
      <label class="flex flex-col gap-1 text-sm text-slate-700">
        {{ strings.login.username }}
        <input
          v-model="username"
          data-testid="login-username"
          type="text"
          name="username"
          autocomplete="username"
          class="rounded-lg border border-slate-300 px-3 py-2"
        />
      </label>
      <label class="flex flex-col gap-1 text-sm text-slate-700">
        {{ strings.login.password }}
        <input
          v-model="password"
          data-testid="login-password"
          type="password"
          name="password"
          autocomplete="current-password"
          class="rounded-lg border border-slate-300 px-3 py-2"
        />
      </label>
      <p v-if="error" data-testid="login-error" class="text-sm text-red-600">{{ strings.login.error }}</p>
      <button type="submit" class="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white">
        {{ strings.login.submit }}
      </button>
    </form>
  </div>
</template>
