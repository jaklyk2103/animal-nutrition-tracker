import './style.css';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { initAuth } from './auth/keycloak';
import { getAnimals, setSelectedAnimalId } from './api/client';
import { registerServiceWorker } from './registerServiceWorker';

async function start(): Promise<void> {
  await initAuth();
  // Until the animal switcher exists, the app works on the first animal the user has access to.
  const animals = await getAnimals();
  setSelectedAnimalId(animals.find((animal) => animal.status === 'active')?.id ?? null);
  createApp(App).use(router).mount('#app');
  registerServiceWorker();
}

void start();
