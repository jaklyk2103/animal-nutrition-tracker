import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client');
  return { ...actual, updateEntry: vi.fn(), deleteEntry: vi.fn() };
});

import { updateEntry } from '../src/api/client';
import { useEntryEditing } from '../src/composables/useEntryEditing';

describe('useEntryEditing', () => {
  afterEach(() => vi.mocked(updateEntry).mockReset());

  const base = { id: 'e1', role: 'consumed', description: 'wątrobka', timestamp: '2026-07-28T10:00:00.000Z' };

  it('sends only the new time for a toilet entry', async () => {
    vi.mocked(updateEntry).mockResolvedValue({} as never);
    const { handleEdit } = useEntryEditing(vi.fn().mockResolvedValue(undefined), vi.fn());

    await handleEdit({ id: 'e2', role: 'excreted', type: 'PEE', description: '', timestamp: base.timestamp });

    const [role, id, payload] = vi.mocked(updateEntry).mock.calls[0];
    expect([role, id]).toEqual(['excreted', 'e2']);
    expect(JSON.parse(JSON.stringify(payload))).toEqual({ type: 'PEE', description: '', timestamp: base.timestamp });
  });

  it('sends a fractional snack pieceCount, not a weight', async () => {
    vi.mocked(updateEntry).mockResolvedValue({} as never);
    const refresh = vi.fn().mockResolvedValue(undefined);
    const { handleEdit } = useEntryEditing(refresh, vi.fn());

    await handleEdit({ ...base, type: 'SNACK', pieceCount: 0.75 });

    expect(updateEntry).toHaveBeenCalledWith('consumed', 'e1', {
      type: 'SNACK',
      description: 'wątrobka',
      timestamp: base.timestamp,
      pieceCount: 0.75,
    });
    expect(refresh).toHaveBeenCalled();
  });

  it('still sends netto and gross weights for food entries', async () => {
    vi.mocked(updateEntry).mockResolvedValue({} as never);
    const { handleEdit } = useEntryEditing(vi.fn().mockResolvedValue(undefined), vi.fn());

    await handleEdit({ ...base, type: 'FOOD', nettoWeightGrams: 40.5 });
    await handleEdit({ ...base, type: 'FOOD', grossWeightGrams: 120 });

    expect(vi.mocked(updateEntry).mock.calls[0][2]).toMatchObject({ nettoWeightGrams: 40.5 });
    expect(vi.mocked(updateEntry).mock.calls[1][2]).toMatchObject({ grossWeightGrams: 120 });
  });
});
