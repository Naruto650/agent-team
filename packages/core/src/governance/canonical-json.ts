import { createHash } from 'node:crypto';

function isPlainObject(value: object): value is Record<string, unknown> {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function canonicalize(value: unknown, seen: WeakSet<object>, path: string): string {
  if (value === null) return 'null';

  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isFinite(value)) {
        throw new TypeError(`canonical JSON only supports finite numbers at ${path}`);
      }
      return JSON.stringify(value);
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
      const entries: string[] = [];
      for (let index = 0; index < value.length; index += 1) {
        if (!(index in value)) {
          throw new TypeError(`canonical JSON cannot encode sparse array hole at ${path}[${index}]`);
        }
        entries.push(canonicalize(value[index], seen, `${path}[${index}]`));
      }
      return `[${entries.join(',')}]`;
    }

    if (!isPlainObject(value)) {
      throw new TypeError(`canonical JSON only supports plain objects at ${path}`);
    }
    if (Object.getOwnPropertySymbols(value).length > 0) {
      throw new TypeError(`canonical JSON does not support symbol keys at ${path}`);
    }

    const descriptors = Object.getOwnPropertyDescriptors(value);
    const entries = Object.keys(value)
      .sort()
      .map((key) => {
        const descriptor = descriptors[key];
        if (!descriptor || !('value' in descriptor)) {
          throw new TypeError(`canonical JSON does not support accessor properties at ${path}.${key}`);
        }
        return `${JSON.stringify(key)}:${canonicalize(descriptor.value, seen, `${path}.${key}`)}`;
      });
    return `{${entries.join(',')}}`;
  } finally {
    seen.delete(value);
  }
}

/** Deterministic strict JSON: keys sorted, array order preserved, no lossy coercions. */
export function canonicalJson(value: unknown): string {
  return canonicalize(value, new WeakSet<object>(), '$');
}

/** Returns an unprefixed, lower-case SHA-256 hex digest of canonicalJson(value). */
export function sha256Hex(value: unknown): string {
  return createHash('sha256').update(canonicalJson(value), 'utf8').digest('hex');
}
