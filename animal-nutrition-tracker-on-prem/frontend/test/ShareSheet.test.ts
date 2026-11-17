import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import ShareSheet from '../src/components/ShareSheet.vue';
import * as client from '../src/api/client';
import type { Animal } from '../src/api/client';
import { DEFAULT_FACTORS } from '../src/nutritionConfig';

let me = 'owner@x.io';
vi.mock('../src/auth/keycloak', () => ({ currentEmail: () => me, getAccessToken: vi.fn(), logout: vi.fn() }));
vi.mock('../src/api/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/api/client')>()),
  inviteMember: vi.fn(),
  removeMember: vi.fn(),
}));

const base: Animal = {
  id: 'a1',
  name: 'Daisy',
  species: 'cat',
  factors: DEFAULT_FACTORS,
  role: 'owner',
  status: 'active',
  members: [
    { email: 'owner@x.io', role: 'owner', status: 'active' },
    { email: 'friend@x.io', role: 'member', status: 'active' },
    { email: 'wait@x.io', role: 'member', status: 'pending' },
  ],
};

describe('ShareSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    me = 'owner@x.io';
  });

  it('separates people with access from pending invitations', () => {
    const wrapper = mount(ShareSheet, { props: { animal: base } });
    expect(wrapper.findAll('[data-testid="member-row"]')).toHaveLength(2);
    expect(wrapper.findAll('[data-testid="pending-row"]')).toHaveLength(1);
    expect(wrapper.find('[data-testid="member-row"]').text()).toContain('(you)');
  });

  it('invites by email and shows the invitation from the response', async () => {
    const updated = { ...base, members: [...base.members, { email: 'new@x.io', role: 'member', status: 'pending' } as const] };
    vi.mocked(client.inviteMember).mockResolvedValue(updated);
    const wrapper = mount(ShareSheet, { props: { animal: base } });
    await wrapper.find('[data-testid="invite-email-input"]').setValue('new@x.io');
    await wrapper.find('[data-testid="invite-form"]').trigger('submit');
    await flushPromises();
    expect(client.inviteMember).toHaveBeenCalledWith('a1', 'new@x.io');
    expect(wrapper.findAll('[data-testid="pending-row"]')).toHaveLength(2);
    expect(wrapper.emitted('changed')).toBeTruthy();
  });

  it('shows the server error when the invite is refused', async () => {
    vi.mocked(client.inviteMember).mockRejectedValue(new Error('this person already has access or a pending invitation'));
    const wrapper = mount(ShareSheet, { props: { animal: base } });
    await wrapper.find('[data-testid="invite-email-input"]').setValue('friend@x.io');
    await wrapper.find('[data-testid="invite-form"]').trigger('submit');
    await flushPromises();
    expect(wrapper.find('[data-testid="share-error"]').text()).toContain('already has access');
  });

  it('lets the owner remove a member and revoke an invitation, but not remove themselves', async () => {
    vi.mocked(client.removeMember).mockResolvedValue();
    const wrapper = mount(ShareSheet, { props: { animal: base } });
    expect(wrapper.findAll('[data-testid="member-remove"]')).toHaveLength(1);
    await wrapper.find('[data-testid="member-remove"]').trigger('click');
    await flushPromises();
    expect(client.removeMember).toHaveBeenCalledWith('a1', 'friend@x.io');
    expect(wrapper.findAll('[data-testid="member-row"]')).toHaveLength(1);
    await wrapper.find('[data-testid="pending-revoke"]').trigger('click');
    await flushPromises();
    expect(client.removeMember).toHaveBeenCalledWith('a1', 'wait@x.io');
    expect(wrapper.findAll('[data-testid="pending-row"]')).toHaveLength(0);
  });

  it('gives members no invite form but a confirmed Leave', async () => {
    me = 'friend@x.io';
    vi.mocked(client.removeMember).mockResolvedValue();
    const wrapper = mount(ShareSheet, { props: { animal: { ...base, role: 'member' } } });
    expect(wrapper.find('[data-testid="invite-form"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="member-remove"]').exists()).toBe(false);
    await wrapper.find('[data-testid="member-leave"]').trigger('click');
    expect(client.removeMember).not.toHaveBeenCalled();
    await wrapper.find('[data-testid="member-leave-confirm"]').trigger('click');
    await flushPromises();
    expect(client.removeMember).toHaveBeenCalledWith('a1', 'friend@x.io');
    expect(wrapper.emitted('left')).toBeTruthy();
  });
});
