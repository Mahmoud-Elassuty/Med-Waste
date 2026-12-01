import { useEffect, useState } from 'react';
import type { ProductCategory, ProductPublicDTO, WasteType } from '@medwaste/shared';
import { Link } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { formatShopMoney } from '../../lib/shop/logic';
import { CartQuantityControl } from './CartQuantityControl';

const wasteMeta: Record<WasteType, { label: Parameters<typeof t>[0]; dot: string; color: string }> = {
  infectious: { label: 'wasteInfectious', dot: 'bg-waste-infectious', color: 'text-waste-infectious' },
  sharps: { label: 'wasteSharps', dot: 'bg-waste-sharps', color: 'text-waste-sharps' },
  pathological: { label: 'wastePathological', dot: 'bg-waste-pathological', color: 'text-waste-pathological' },
  pharmaceutical: { label: 'wastePharmaceutical', dot: 'bg-waste-pharmaceutical', color: 'text-waste-pharmaceutical' },
  chemical: { label: 'wasteChemical', dot: 'bg-waste-chemical', color: 'text-waste-chemical' },
  general: { label: 'wasteGeneral', dot: 'bg-waste-general', color: 'text-waste-general' },
};

const categoryColor: Record<ProductCategory, string> = {
  containers: 'text-teal-700',
  bags: 'text-waste-infectious',
  safety: 'text-teal-500',
  labels: 'text-signal-500',
  cleaning: 'text-waste-general',
  tools: 'text-teal-700',
};

function streamLabel(product: ProductPublicDTO): string {
  if (product.wasteTypes.length > 1) return t('shopAllStreams');
  const stream = product.wasteTypes[0];
  return stream ? t(wasteMeta[stream].label) : t('shopAllStreams');
}

export function ShopProductCard({ product, quantity, onAdd, onSetQuantity }: {
  product: ProductPublicDTO;
  quantity: number;
  onAdd: () => void;
  onSetQuantity: (quantity: number) => void;
}) {
  const stream = product.wasteTypes[0];
  return <article data-testid="shop-product-card" data-product-sku={product.sku} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-mist-100 bg-white shadow-sm transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none motion-reduce:transition-none">
    <Link
      to={`/shop/${product.slug}`}
      aria-label={`${t('shopViewProduct')}: ${product.name}`}
      className="block w-full rounded-none text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal-500"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-white-50">
        <ProductImage product={product} decorative />
        <span className="absolute left-2 top-2 hidden min-h-8 items-center gap-2 rounded-full border border-mist-100 bg-white/95 px-3 py-1 text-xs font-semibold text-ink-900 shadow-sm sm:inline-flex">
          <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${stream ? wasteMeta[stream].dot : 'bg-teal-700'}`} />
          <span>{streamLabel(product)}</span>
        </span>
      </div>
      <span className="block space-y-1.5 p-2.5 pb-0 sm:space-y-2 sm:p-4 sm:pb-0">
        <span className="hidden font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-slate-500 sm:block">{product.sku}</span>
        <span role="heading" aria-level={2} className="block min-h-9 font-display text-sm font-semibold leading-tight text-ink-900 group-hover:text-teal-700 sm:min-h-0 sm:text-xl">{product.name}</span>
        <span className="hidden min-h-10 text-sm leading-5 text-slate-500 sm:block">{product.description}</span>
      </span>
    </Link>
    <div className="mt-auto flex flex-col gap-2 p-2.5 pt-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-4 sm:pt-3">
      <span className="break-all font-mono text-[11px] font-semibold tabular-nums text-ink-900 sm:text-sm">{formatShopMoney(product.price)}</span>
      <CartQuantityControl product={product} quantity={quantity} onAdd={onAdd} onSetQuantity={onSetQuantity} compact />
    </div>
  </article>;
}

export function ProductImage({ product, decorative = false, className = '', fit = 'cover' }: {
  product: ProductPublicDTO;
  decorative?: boolean;
  className?: string;
  fit?: 'cover' | 'contain';
}) {
  const [source, setSource] = useImageSource(product.images);
  if (source) return <img
    src={source}
    alt={decorative ? '' : product.name}
    width={512}
    height={384}
    loading={decorative ? 'lazy' : 'eager'}
    decoding="async"
    onError={() => setSource(null)}
    className={`h-full w-full object-${fit} ${className}`}
  />;

  const stream = product.wasteTypes[0];
  const tint = stream ? wasteMeta[stream].color : categoryColor[product.category];
  return <div role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : product.name} className={`grid h-full w-full place-items-center bg-mist-100 p-6 ${tint} ${className}`}>
    <svg viewBox="0 0 320 240" className="h-full w-full max-h-56" aria-hidden="true">
      <ellipse cx="160" cy="204" rx="77" ry="12" className="fill-ink-900/10" />
      {product.category === 'containers' && <g>
        <path d="M99 72h122l-9-20H108z" className="fill-current" />
        <rect x="105" y="72" width="110" height="126" rx="17" className="fill-current" />
        <rect x="131" y="57" width="58" height="10" rx="5" className="fill-ink-900/20" />
        <rect x="127" y="108" width="66" height="49" rx="7" className="fill-white/90" />
        <path d="m160 116 17 28h-34z" className="fill-ink-900/80" />
        <path d="M160 125v9m0 5v1" className="stroke-signal-500" strokeWidth="4" strokeLinecap="round" />
      </g>}
      {product.category === 'bags' && <g>
        <path d="m108 72 18-24 20 21 18-21 20 24h24l-7 17v94q0 14-14 14h-96q-14 0-14-14V89l-7-17z" className="fill-current" />
        <path d="M133 78h54m-69 24h84" className="stroke-white/60" strokeWidth="5" strokeLinecap="round" />
        <circle cx="160" cy="143" r="27" className="fill-white/90" />
        <path d="M160 124v38m-19-19h38" className="stroke-current" strokeWidth="4" strokeLinecap="round" />
      </g>}
      {product.category === 'labels' && <g>
        <rect x="77" y="64" width="164" height="122" rx="13" className="fill-white" />
        <rect x="90" y="77" width="138" height="96" rx="9" className="fill-current" />
        <path d="m160 91 21 36h-42z" className="fill-ink-900/80" />
        <path d="M160 104v12m0 6v1" className="stroke-signal-500" strokeWidth="4" strokeLinecap="round" />
      </g>}
      {!['containers', 'bags', 'labels'].includes(product.category) && <g>
        <rect x="87" y="61" width="146" height="139" rx="20" className="fill-white stroke-current" strokeWidth="9" />
        <path d="M117 99h86m-86 24h86m-86 24h58" className="stroke-current" strokeWidth="7" strokeLinecap="round" />
        <circle cx="160" cy="176" r="8" className="fill-current" />
      </g>}
    </svg>
  </div>;
}

function useImageSource(images: string[]): [string | null, (source: string | null) => void] {
  // Product records are stable from the query; initialize directly from their first local path.
  const [source, setSource] = useState<string | null>(images[0] ?? null);
  useEffect(() => setSource(images[0] ?? null), [images]);
  return [source, setSource];
}
