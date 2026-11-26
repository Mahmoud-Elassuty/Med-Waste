import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { matchRoutes } from 'react-router-dom';
import { router } from './router';

const sourceRoot = resolve(process.cwd(), 'client', 'src');
const directLinkContext = /(?:\bto\s*=\s*\{?\s*|\bto\s*:\s*|\bhref\s*=\s*\{?\s*|\bhref\s*:\s*|\bnavigate\s*\(\s*)$/;
const literals = /`([^`\r\n]*)`|'([^'\r\n]*)'|"([^"\r\n]*)"/g;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

function adminLinkPatterns(): Array<{ source: string; pattern: string }> {
  return sourceFiles(sourceRoot).flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    return [...source.matchAll(literals)].flatMap((match) => {
      const literal = match[1] ?? match[2] ?? match[3] ?? '';
      if (!literal.startsWith('/admin/')) return [];
      if (!directLinkContext.test(source.slice(0, match.index))) return [];
      let pattern = literal.replace(/\$\{[^}]*\}/g, ':param').split(/[?#]/, 1)[0]!;
      const following = source.slice((match.index ?? 0) + match[0].length);
      if (pattern.endsWith('/') && /^\s*\+/.test(following)) pattern += ':param';
      return [{ source: file.slice(sourceRoot.length + 1), pattern }];
    });
  });
}

describe('admin links', () => {
  it('matches every statically declared admin link to the registered route table', () => {
    const unmatched = adminLinkPatterns().filter(({ pattern }) => !matchRoutes(router.routes, pattern.replace(/:[^/]+/g, 'route-param')));
    expect(unmatched, `Unmatched admin links:\n${unmatched.map(({ source, pattern }) => `- ${source}: ${pattern}`).join('\n')}`).toEqual([]);
  });
});
