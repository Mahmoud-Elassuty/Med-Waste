import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMinus, faPlus } from '@fortawesome/free-solid-svg-icons';
import type { ProductPublicDTO } from '@medwaste/shared';
import { Button } from '../ui/Button';
import { formatShopMoney } from '../../lib/shop/logic';
import { t } from '../../lib/i18n';

export function CartQuantityControl({ product, quantity, onAdd, onSetQuantity, compact = false }: {
  product: ProductPublicDTO;
  quantity: number;
  onAdd: () => void;
  onSetQuantity: (quantity: number) => void;
  compact?: boolean;
}) {
  if (quantity === 0) return <Button
    type="button"
    variant="primary"
    size="sm"
    leadingIcon={faPlus}
    onClick={onAdd}
    aria-label={`${t('shopAddToCart')}: ${product.name}`}
    className={`min-h-11 ${compact ? 'px-3' : 'w-full'}`}
  >{t('shopAddToCart')}</Button>;

  return <div role="group" aria-label={`${product.name} quantity`} className="inline-flex min-h-11 items-center overflow-hidden rounded-lg border border-mist-100 bg-white-50">
    <button
      type="button"
      onClick={() => onSetQuantity(quantity - 1)}
      aria-label={`${t('shopDecreaseQuantity')} ${product.name}`}
      className="grid h-11 w-11 shrink-0 place-items-center text-ink-900 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"
    ><FontAwesomeIcon icon={faMinus} aria-hidden="true" /></button>
    <output aria-label={`${product.name} quantity`} className="min-w-9 px-1 text-center font-mono text-sm tabular-nums text-ink-900">{quantity}</output>
    <button
      type="button"
      onClick={() => onSetQuantity(quantity + 1)}
      aria-label={`${t('shopIncreaseQuantity')} ${product.name}`}
      className="grid h-11 w-11 shrink-0 place-items-center text-ink-900 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"
    ><FontAwesomeIcon icon={faPlus} aria-hidden="true" /></button>
  </div>;
}

export function ProductPrice({ amount }: { amount: number }) {
  return <span className="font-mono text-sm font-semibold tabular-nums text-ink-900">{formatShopMoney(amount)}</span>;
}
