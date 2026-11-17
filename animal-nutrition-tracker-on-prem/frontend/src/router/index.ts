import { createRouter, createWebHistory } from 'vue-router';
import TodayView from '../views/TodayView.vue';
import HistoryView from '../views/HistoryView.vue';
import DayDetailView from '../views/DayDetailView.vue';
import AnimalsView from '../views/AnimalsView.vue';
import { activeAnimals, defaultAnimalId, ensureAnimalsLoaded, selectAnimal } from '../animals/store';
import { useDayFinishFor } from '../dayFinish';

const Blank = { render: () => null };

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: Blank },
    { path: '/animals', name: 'animals', component: AnimalsView },
    { path: '/animals/:animalId/today', name: 'today', component: TodayView },
    { path: '/animals/:animalId/history', name: 'history', component: HistoryView },
    { path: '/animals/:animalId/history/:date', name: 'day-detail', component: DayDetailView, props: true },
    // Links from before the app knew about animals.
    { path: '/history', redirect: { name: 'home' } },
    { path: '/history/:date', redirect: { name: 'home' } },
  ],
});

router.beforeEach(async (to) => {
  await ensureAnimalsLoaded();

  if (to.name === 'home') {
    const id = defaultAnimalId();
    return id ? { name: 'today', params: { animalId: id } } : { name: 'animals' };
  }

  const animalId = to.params.animalId;
  if (typeof animalId === 'string') {
    if (!activeAnimals.value.some((a) => a.id === animalId)) return { name: 'home' };
    selectAnimal(animalId);
    useDayFinishFor(animalId);
  }
  return true;
});
