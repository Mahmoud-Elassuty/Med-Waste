import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { matchPath, type RouteObject } from 'react-router-dom';
import { router } from './router';

const sourceRoot = resolve(process.cwd(), 'client', 'src');
const directLinkContext = /(?:\bto\s*=\s*\{?\s*|\bto\s*:\s*|\bhref\s*=\s*\{?\s*|\bhref\s*:\s*|\bnavigate\s*\(\s*)$/;
const literals = /`([^`\r\n]*)`|'([^'\r\n]*)'|"([^"\r\n]*)"/g;
const routePrefix = /^\/(?:admin|app|shop(?=\/|\?|$)|packages(?=\/|\?|$)|waste-guide(?=\/|\?|$)|contact(?=\/|\?|$)|about(?=\/|\?|$)|login(?=\/|\?|$)|register(?=\/|\?|$)|checkout(?=\/|\?|$)|verify(?=\/|\?|$)|terms(?=\/|\?|$)|privacy(?=\/|\?|$)|medical-waste-policy(?=\/|\?|$)|styleguide(?=\/|\?|$))/;

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.test.ts') && !entry.name.endsWith('.test.tsx') ? [path] : [];
  });
}

function routePatterns(routes: RouteObject[], prefix = ''): string[] {
  return routes.flatMap((route) => {
    const current = route.path
      ? route.path.startsWith('/') ? route.path : `${prefix.replace(/\/$/, '')}/${route.path}`
      : prefix;
    const own = route.path && route.path !== '*' ? [current || '/'] : route.index ? [current || '/'] : [];
    return [...own, ...routePatterns(route.children ?? [], current)];
  });
}

function internalLinkPatterns(): Array<{ source: string; pattern: string }> {
  return sourceFiles(sourceRoot).flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    return [...source.matchAll(literals)].flatMap((match) => {
      const literal = match[1] ?? match[2] ?? match[3] ?? '';
      const before = source.slice(Math.max(0, (match.index ?? 0) - 160), match.index);
      const after = source.slice((match.index ?? 0) + match[0].length);
      const directLink = directLinkContext.test(before) || /(?:\bto\s*=\s*\{[^}]*|\bto\s*:\s*[^,}]*|\bhref\s*=\s*\{[^}]*|\bhref\s*:\s*[^,}]*|\bnavigate\s*\([^)]*)$/s.test(before);
      // API endpoint strings share the same /admin prefix but are not browser routes.
      if (!directLink || !routePrefix.test(literal)) return [];
      let pattern = literal.replace(/\$\{[^}]*\}/g, ':route-param').split(/[?#]/, 1)[0]!;
      if (pattern.endsWith('/') && /^\s*\+/.test(after)) pattern += ':route-param';
      pattern = pattern.replace(/\/$/, '') || '/';
      if (!pattern.startsWith('/') || /\.[a-z0-9]{2,5}$/i.test(pattern)) return [];
      return [{ source: file.slice(sourceRoot.length + 1), pattern }];
    });
  });
}

describe('internal links', () => {
  it('matches every in-code internal page path to a registered route', () => {
    const routes = routePatterns(router.routes);
    const unmatched = internalLinkPatterns().filter(({ pattern }) => !routes.some((route) => matchPath({ path: route, end: true }, pattern)));
    expect(unmatched, `Unmatched internal links:\n${unmatched.map(({ source, pattern }) => `- ${source}: ${pattern}`).join('\n')}`).toEqual([]);
  });
});
