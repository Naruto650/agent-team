import { describe, expect, it } from 'vitest';
import { assertWriteScopePaths, isPathInWriteScope, normalizePath } from '../src/scope.js';

describe('write scope', () => {
  it('accepts files below a directory scope and rejects sibling paths', () => {
    expect(isPathInWriteScope('src/pages/home/index.tsx', ['src/pages/home'])).toBe(true);
    expect(isPathInWriteScope('src/pages/admin/index.tsx', ['src/pages/home'])).toBe(false);
  });

  it('accepts recursive glob scopes and rejects absolute or traversing paths', () => {
    expect(isPathInWriteScope('src/pages/home/index.tsx', ['src/pages/**'])).toBe(true);
    expect(() => assertWriteScopePaths(['../secret.txt'], ['src/**'])).toThrow('outside write scope');
    expect(() => assertWriteScopePaths(['C:/secret.txt'], ['src/**'])).toThrow('outside write scope');
  });

  it('canonicalizes separators and trailing separators for ownership checks', () => {
    expect(normalizePath('src\\pages\\index.ts/')).toBe('src/pages/index.ts');
  });
});
