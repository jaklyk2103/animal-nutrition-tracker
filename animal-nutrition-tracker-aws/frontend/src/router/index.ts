import { watch } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import TodayView from '../views/TodayView.vue';
import HistoryView from '../views/HistoryView.vue';
import DayDetailView from '../views/DayDetailView.vue';
import LoginView from '../views/LoginView.vue';
import { isAuthenticated } from '../auth/session';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'today', component: TodayView },
    { path: '/history', name: 'history', component: HistoryView },
    { path: '/history/:date', name: 'day-detail', component: DayDetailView, props: true },
    { path: '/login', name: 'login', component: LoginView },
  ],
});

router.beforeEach((to) => {
  if (to.name !== 'login' && !isAuthenticated.value) {
    return { name: 'login' };
  }
  if (to.name === 'login' && isAuthenticated.value) {
    return { name: 'today' };
  }
});

watch(isAuthenticated, (authenticated) => {
  if (!authenticated && router.currentRoute.value.name !== 'login') {
    router.push({ name: 'login' });
  }
});
