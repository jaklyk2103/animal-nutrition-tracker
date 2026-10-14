import { describe, it, expect } from 'vitest';
import { readNumberEnv } from '../src/nutritionConfig';

describe('readNumberEnv', () => {
  it('parses a numeric string', () => {
    expect(readNumberEnv('350', 35)).toBe(350);
  });

  it('falls back when the value is undefined', () => {
    expect(readNumberEnv(undefined, 35)).toBe(35);
  });

  it('falls back when the value is an empty string, so a declared-but-blank env var does not silently become 0', () => {
    expect(readNumberEnv('', 35)).toBe(35);
  });

  it('falls back when the value is not a valid number', () => {
    expect(readNumberEnv('not-a-number', 35)).toBe(35);
  });
});
