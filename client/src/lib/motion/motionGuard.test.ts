import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(process.cwd(), 'client', 'src');

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.') ? [path] : [];
  });
}

describe('public motion boundary', () => {
  it('keeps dashboard and shared navigation free of public motion imports', () => {
    const protectedFiles = [
      ...sourceFiles(join(root, 'pages', 'dashboard')),
      ...sourceFiles(join(root, 'components', 'dashboard')),
      join(root, 'layouts', 'DashboardShell.tsx'),
      join(root, 'components', 'brand', 'Navbar.tsx'),
      join(root, 'components', 'brand', 'Footer.tsx'),
      join(root, 'components', 'brand', 'Logo.tsx'),
      join(root, 'components', 'brand', 'LogoMark.tsx'),
    ];
    const offenders = protectedFiles.filter((file) => /from\s+['"][^'"]*(?:motion\/react|framer-motion|lib\/motion)/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('uses lightweight m elements in public pages', () => {
    const offenders = sourceFiles(join(root, 'pages', 'public')).filter((file) => /\bmotion\.[a-z]/.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
