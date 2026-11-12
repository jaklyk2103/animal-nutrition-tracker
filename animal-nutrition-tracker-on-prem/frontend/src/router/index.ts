import { createRouter, createWebHistory } from 'vue-router';
import TodayView from '../views/TodayView.vue';
import HistoryView from '../views/HistoryView.vue';
import DayDetailView from '../views/DayDetailView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'today', component: TodayView },
    { path: '/history', name: 'history', component: HistoryView },
    { path: '/history/:date', name: 'day-detail', component: DayDetailView, props: true },
  ],
});
