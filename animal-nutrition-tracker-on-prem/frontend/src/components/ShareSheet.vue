<script setup lang="ts">
import { computed, ref } from 'vue';
import { strings } from '../strings';
import { inviteMember, removeMember, type Animal } from '../api/client';
import { currentEmail } from '../auth/keycloak';
import BottomSheet from './BottomSheet.vue';

const props = defineProps<{ animal: Animal }>();
const emit = defineEmits<{ close: []; changed: []; left: [] }>();

const email = ref('');
const busy = ref(false);
const error = ref('');
const confirmingLeave = ref(false);
// The invite/remove responses carry the fresh animal, so the sheet shows the result without a reload.
const current = ref<Animal>(props.animal);

const isOwner = computed(() => current.value.role === 'owner');
const active = computed(() => current.value.members.filter((m) => m.status === 'active'));
const pending = computed(() => current.value.members.filter((m) => m.status === 'pending'));
const myEmail = computed(() => currentEmail());

async function invite(): Promise<void> {
  const value = email.value.trim();
  if (!value) return;
  busy.value = true;
  error.value = '';
  try {
    current.value = await inviteMember(current.value.id, value);
    email.value = '';
    emit('changed');
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.animals.errors.invite;
  } finally {
    busy.value = false;
  }
}

async function remove(memberEmail: string): Promise<void> {
  busy.value = true;
  error.value = '';
  try {
    await removeMember(current.value.id, memberEmail);
    if (memberEmail === myEmail.value) {
      emit('left');
      return;
    }
    current.value = { ...current.value, members: current.value.members.filter((m) => m.email !== memberEmail) };
    emit('changed');
  } catch (err) {
    error.value = err instanceof Error ? err.message : strings.animals.errors.remove;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <BottomSheet :title="`${strings.animals.shareTitle} — ${current.name}`" @close="emit('close')">
    <div class="space-y-4">
      <form v-if="isOwner" class="space-y-2" data-testid="invite-form" @submit.prevent="invite">
        <p class="text-sm text-slate-600">{{ strings.animals.shareText }}</p>
        <div class="flex gap-2">
          <input
            v-model="email"
            data-testid="invite-email-input"
            type="email"
            required
            :placeholder="strings.animals.emailPlaceholder"
            class="min-h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3 text-base"
          />
          <button
            type="submit"
            data-testid="invite-submit"
            :disabled="busy || !email.trim()"
            class="min-h-11 rounded-md bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {{ strings.animals.invite }}
          </button>
        </div>
      </form>
      <p v-else class="text-sm text-slate-600">{{ strings.animals.onlyOwnerCanShare }}</p>

      <p v-if="error" data-testid="share-error" class="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{{ error }}</p>

      <section>
        <h3 class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
          {{ strings.animals.peopleWithAccess }}
        </h3>
        <ul class="divide-y divide-slate-100">
          <li
            v-for="member in active"
            :key="member.email"
            data-testid="member-row"
            class="flex min-h-12 items-center gap-2"
          >
            <span class="min-w-0 flex-1 truncate text-sm text-slate-900">
              {{ member.email }}
              <span v-if="member.email === myEmail" class="text-slate-500">({{ strings.animals.you }})</span>
            </span>
            <span class="text-xs text-slate-500">
              {{ member.role === 'owner' ? strings.animals.owner : strings.animals.member }}
            </span>
            <button
              v-if="isOwner && member.role !== 'owner'"
              type="button"
              data-testid="member-remove"
              :disabled="busy"
              class="rounded-md px-2 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
              @click="remove(member.email)"
            >
              {{ strings.animals.remove }}
            </button>
            <template v-else-if="!isOwner && member.email === myEmail">
              <button
                v-if="!confirmingLeave"
                type="button"
                data-testid="member-leave"
                class="rounded-md px-2 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                @click="confirmingLeave = true"
              >
                {{ strings.animals.leave }}
              </button>
              <button
                v-else
                type="button"
                data-testid="member-leave-confirm"
                :disabled="busy"
                class="rounded-md bg-red-600 px-2 py-2 text-xs font-semibold text-white"
                @click="remove(member.email)"
              >
                {{ strings.animals.leaveQuestion }} {{ strings.animals.confirm }}
              </button>
            </template>
          </li>
        </ul>
      </section>

      <section v-if="pending.length > 0">
        <h3 class="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
          {{ strings.animals.pendingInvites }}
        </h3>
        <ul class="divide-y divide-slate-100">
          <li v-for="member in pending" :key="member.email" data-testid="pending-row" class="flex min-h-12 items-center gap-2">
            <span class="min-w-0 flex-1 truncate text-sm text-slate-900">{{ member.email }}</span>
            <button
              v-if="isOwner"
              type="button"
              data-testid="pending-revoke"
              :disabled="busy"
              class="rounded-md px-2 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
              @click="remove(member.email)"
            >
              {{ strings.animals.revoke }}
            </button>
          </li>
        </ul>
      </section>
    </div>
  </BottomSheet>
</template>
