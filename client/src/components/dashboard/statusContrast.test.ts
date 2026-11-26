import { describe, expect, it } from 'vitest';
import tailwindConfig from '../../../tailwind.config';
import { statusBadgeMap } from './StatusBadge';
import { streamChipClassName } from './StreamChip';
import { stockTagClassNames, visibilityTagClassName } from '../../pages/dashboard/admin/shop/ShopShared';
import { inquiryTypeChipClassName } from '../../pages/dashboard/admin/InquiriesPage';
import { packagePopularChipClassName, packageVisibilityChipClassNames } from '../../pages/dashboard/admin/PackagesPage';

const palette = tailwindConfig.theme.extend.colors as Record<string, string | Record<string, string>>;
const pageSurface = '#F6F8F8';

function colorForToken(token: string): string {
  const direct = palette[token];
  if (typeof direct === 'string') return direct;
  const separator = token.lastIndexOf('-');
  const group = palette[token.slice(0, separator)];
  const shade = token.slice(separator + 1);
  if (group && typeof group === 'object' && group[shade]) return group[shade];
  throw new Error(`Unknown Tailwind color token: ${token}`);
}

function firstColorToken(className: string, prefix: 'text-' | 'bg-'): string | undefined {
  return className.split(/\s+/)
    .map((utility) => utility.startsWith(prefix) ? utility.slice(prefix.length) : '')
    .find((token) => {
      if (!token || token.startsWith('[')) return false;
      try {
        colorForToken(token.split('/')[0]!);
        return true;
      } catch {
        return false;
      }
    });
}

function rgb(hex: string): [number, number, number] {
  const normalized = hex.replace('#', '');
  return [0, 2, 4].map((offset) => Number.parseInt(normalized.slice(offset, offset + 2), 16)) as [number, number, number];
}

function blend(foreground: string, background: string, alpha: number): string {
  const foregroundRgb = rgb(foreground);
  const backgroundRgb = rgb(background);
  return `#${foregroundRgb.map((channel, index) => Math.round(channel * alpha + backgroundRgb[index]! * (1 - alpha)).toString(16).padStart(2, '0')).join('')}`;
}

function linearize(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** Pure WCAG 2.x contrast ratio for two opaque sRGB hex colors. */
function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const [red, green, blue] = rgb(hex).map(linearize);
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
  };
  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);
  return (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05);
}

function tokensFromClasses(className: string, pairName: string, surface = pageSurface) {
  const foregroundToken = firstColorToken(className, 'text-');
  const backgroundClass = firstColorToken(className, 'bg-');
  if (!foregroundToken || !backgroundClass) throw new Error(`${pairName}: expected foreground and background color classes in "${className}"`);
  const [backgroundToken, opacity] = backgroundClass.split('/');
  const tokenBackground = colorForToken(backgroundToken!);
  return {
    name: pairName,
    foreground: colorForToken(foregroundToken),
    background: opacity ? blend(tokenBackground, surface, Number(opacity) / 100) : tokenBackground,
  };
}

describe('text and background contrast tokens', () => {
  it('keeps every status badge and shop label at WCAG AA normal-text contrast', () => {
    expect(stockTagClassNames.out, 'Stock label Out of stock color tokens').toContain('bg-status-cancelled/10');
    expect(stockTagClassNames.out, 'Stock label Out of stock text token').toContain('text-status-stock-out-text');
    const statusPairs = Object.entries(statusBadgeMap).flatMap(([kind, statuses]) => Object.entries(statuses).map(([status, meta]) =>
      tokensFromClasses(meta.classes, `StatusBadge ${kind}.${status}`)));
    const pairs = [
      ...statusPairs,
      tokensFromClasses(stockTagClassNames.low, 'Stock label Low'),
      {
        name: 'Stock label Out of stock (measured browser background)',
        foreground: colorForToken('status-stock-out-text'),
        background: '#F0F1F2',
      },
      tokensFromClasses(streamChipClassName, 'Waste stream chip'),
      tokensFromClasses(visibilityTagClassName, 'Visibility chip Hidden', '#FFFFFF'),
      tokensFromClasses(inquiryTypeChipClassName, 'Inquiry type chip'),
      tokensFromClasses(packageVisibilityChipClassNames.visible, 'Package visibility chip Visible'),
      tokensFromClasses(packageVisibilityChipClassNames.hidden, 'Package visibility chip Hidden'),
      tokensFromClasses(packagePopularChipClassName, 'Package Popular chip'),
    ];

    for (const pair of pairs) {
      const ratio = contrastRatio(pair.foreground, pair.background);
      expect(ratio, `${pair.name}: ${ratio.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
