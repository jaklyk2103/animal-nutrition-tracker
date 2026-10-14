import './style.css';
import { createApp } from 'vue';
import App from './App.vue';
import { router } from './router';
import { registerServiceWorker } from './registerServiceWorker';

createApp(App).use(router).mount('#app');
registerServiceWorker();
