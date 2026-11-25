import { createHash } from 'node:crypto';

function canonicalize(value: unknown, seen: WeakSet<object>, path: string): string {
  if (value === null) {
    return 'null';
  }

  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      return Number.isFinite(value) ? JSON.stringify(value) : 'null';
    case 'string':
      return JSON.stringify(value);
    case 'bigint':
      throw new TypeError(`canonical JSON does not support bigint at ${path}`);
    case 'symbol':
    case 'function':
    case 'undefined':
      throw new TypeError(`canonical JSON cannot encode ${typeof value} at ${path}`);
    case 'object':
      break;
    default:
      throw new TypeError(`canonical JSON cannot encode ${typeof value} at ${path}`);
  }

  if (seen.has(value)) {
    throw new TypeError(`canonical JSON cannot encode a cycle at ${path}`);
  }

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return `[${value
        .map((item, index) => {
          if (
            item === undefined ||
            typeof item === 'function' ||
            typeof item === 'symbol'
          ) {
            return 'null';
          }
          return canonicalize(item, seen, `${path}[${index}]`);
        })
        .join(',')}]`;
    }

    const entries = Object.keys(value)
      .sort()
      .flatMap((key) => {
        const item = (value as Record<string, unknown>)[key];
        if (
          item === undefined ||
          typeof item === 'function' ||
          typeof item === 'symbol'
        ) {
          return [];
        }
        return [`${JSON.stringify(key)}:${canonicalize(item, seen, `${path}.${key}`)}`];
      });

    return `{${entries.join(',')}}`;
  } finally {
    seen.delete(value);
  }
}

/**
 * Deterministic JSON: object keys are sorted recursively and array order is preserved.
 * The output follows JSON serialization semantics for non-finite numbers and undefined
 * values inside arrays/objects.
 */
export function canonicalJson(value: unknown): string {
  return canonicalize(value, new WeakSet<object>(), '$');
}

/** Returns an unprefixed, lower-case SHA-256 hex digest of canonicalJson(value). */
export function sha256Hex(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value), 'utf8').digest('hex');
}
