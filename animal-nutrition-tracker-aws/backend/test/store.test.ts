import { describe, it, expect, vi } from 'vitest';
import type { S3Client } from '@aws-sdk/client-s3';
import { createStore } from '../src/store';
import { emptyData, addEntry } from '../src/entries';

function fakeS3Client({ existingBody }: { existingBody?: string } = {}) {
  const putCalls: unknown[] = [];
  const send = vi.fn(async (command: { constructor: { name: string }; input?: unknown }) => {
    const commandName = command.constructor.name;
    if (commandName === 'GetObjectCommand') {
      if (existingBody === undefined) {
        const error = new Error('not found') as Error & { name: string };
        error.name = 'NoSuchKey';
        throw error;
      }
      return { Body: { transformToString: async () => existingBody } };
    }
    if (commandName === 'PutObjectCommand') {
      putCalls.push(command.input);
      return {};
    }
    throw new Error(`Unexpected command: ${commandName}`);
  });
  return { putCalls, send } as unknown as S3Client & { putCalls: unknown[] };
}

describe('createStore', () => {
  it('returns empty data when the object does not exist yet', async () => {
    const s3Client = fakeS3Client();
    const store = createStore({ s3Client, bucket: 'my-bucket' });
    const data = await store.readData();
    expect(data).toEqual(emptyData());
  });

  it('parses existing JSON from S3', async () => {
    let existing = emptyData();
    ({ data: existing } = addEntry(
      existing,
      'prepared',
      { type: 'FOOD', description: 'Dry food', nettoWeightGrams: 10 },
      { id: '1', timestamp: '2026-07-27T00:00:00.000Z' }
    ));
    const s3Client = fakeS3Client({ existingBody: JSON.stringify(existing) });
    const store = createStore({ s3Client, bucket: 'my-bucket' });
    const data = await store.readData();
    expect(data).toEqual(existing);
  });

  it('writes JSON to the configured bucket and key', async () => {
    const s3Client = fakeS3Client();
    const store = createStore({ s3Client, bucket: 'my-bucket', key: 'custom.json' });
    await store.writeData(emptyData());
    expect(s3Client.putCalls).toHaveLength(1);
    expect(s3Client.putCalls[0]).toMatchObject({
      Bucket: 'my-bucket',
      Key: 'custom.json',
      Body: JSON.stringify(emptyData()),
      ContentType: 'application/json',
    });
  });
});
