import './style.css';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { initAuth } from './auth/keycloak';
import { registerServiceWorker } from './registerServiceWorker';

async function start(): Promise<void> {
  await initAuth();
  createApp(App).use(router).mount('#app');
  registerServiceWorker();
}

void start();
