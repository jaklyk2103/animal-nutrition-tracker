<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppShell from './components/AppShell.vue';

const route = useRoute();
const activeRouteName = computed(() => String(route.name ?? ''));
</script>

<template>
  <router-view v-if="activeRouteName === 'login'" />
  <AppShell v-else :active-route-name="activeRouteName">
    <router-view />
  </AppShell>
</template>
