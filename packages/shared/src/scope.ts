export function normalizePath(value: string): string {
  return value.replaceAll('\\', '/').replace(/^\.\//, '').replace(/\/+$/, '');
}

export function isPathInWriteScope(file: string, writeScope: string[]): boolean {
  const candidate = normalizePath(file);
  if (candidate.startsWith('/') || /^[A-Za-z]:\//.test(candidate) || candidate.split('/').includes('..')) {
    return false;
  }

  return writeScope.some((rawPattern) => {
    const pattern = normalizePath(rawPattern);
    if (pattern.endsWith('/**')) {
      const base = pattern.slice(0, -3);
      return candidate === base || candidate.startsWith(`${base}/`);
    }
    if (pattern.includes('*')) return false;
    return candidate === pattern || candidate.startsWith(`${pattern}/`);
  });
}

export function assertWriteScopePaths(files: string[], writeScope: string[]): void {
  for (const file of files) {
    if (!isPathInWriteScope(file, writeScope)) {
      throw new Error(`changed file outside write scope: ${file}`);
    }
  }
}