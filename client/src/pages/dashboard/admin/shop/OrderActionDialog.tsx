import { useRef, useState, type FormEvent } from 'react';
import { adminOrderActionInputSchema, formatCatalogMoney, type Order, type OrderAction } from '@medwaste/shared';
import { Modal } from '../../../../components/ui/Modal';
import { Button } from '../../../../components/ui/Button';
import { Field } from '../../../../components/ui/Field';
import { useToast } from '../../../../components/ui/Toast';
import { useAdminOrderAction } from '../../../../hooks/useAdminShop';
import { ApiError } from '../../../../lib/api';
import { t } from '../../../../lib/i18n';
import { shopControl, useDialogFocusReturn } from './ShopShared';

export const orderActionText = {
  confirm: { title: 'adminShopConfirmTitle', description: 'adminShopConfirmDescription', button: 'adminShopConfirm', success: 'adminShopConfirmed' },
  deliver: { title: 'adminShopDeliverTitle', description: 'adminShopDeliverDescription', button: 'adminShopDeliver', success: 'adminShopDelivered' },
  cancel: { title: 'adminShopCancelTitle', description: 'adminShopCancelDescription', button: 'adminShopCancelOrder', success: 'adminShopCancelled' },
} as const;
export function OrderActionDialog({ order, action, onClose }: { order: Order; action: OrderAction; onClose: () => void }) {
  useDialogFocusReturn();
  const mutation = useAdminOrderAction();
  const toast = useToast();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [noteError, setNoteError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  const copy = orderActionText[action];
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setNoteError(''); setError('');
    const input = adminOrderActionInputSchema.safeParse({ note });
    if (!input.success) { setNoteError(t('adminShopNoteError')); return; }
    try { await mutation.mutateAsync({ id: order.id, action, input: input.data }); toast.success(t(copy.success)); onClose(); }
    catch (cause) {
      setError(t(cause instanceof ApiError && cause.code === 'INVALID_TRANSITION' ? 'adminShopTransitionError' : 'adminShopActionError'));
      window.setTimeout(() => errorRef.current?.focus(), 0);
    }
  };
  return <Modal open title={t(copy.title).replace('{number}', order.number)} description={t(copy.description)} onOpenChange={(open) => { if (!open && !mutation.isPending) onClose(); }} footer={<div className="flex flex-wrap justify-end gap-3"><Button variant="outline" disabled={mutation.isPending} onClick={onClose}>{t(action === 'cancel' ? 'adminShopKeepOrder' : 'adminShopCancel')}</Button><Button form="order-action-form" type="submit" variant={action === 'cancel' ? 'secondary' : 'primary'} className={action === 'cancel' ? 'bg-status-cancelled hover:bg-status-cancelled/90' : undefined} loading={mutation.isPending} disabled={mutation.isPending}>{t(copy.button)}</Button></div>}>
    <form id="order-action-form" onSubmit={(event) => void submit(event)} className="grid min-w-0 gap-4">
      <p className="rounded-xl bg-white-50 p-3 font-mono text-sm">{t('adminShopActionSummary').replace('{count}', String(order.items.reduce((sum, item) => sum + item.quantity, 0))).replace('{total}', formatCatalogMoney(order.totalPiasters))}</p>
      {error && <p ref={errorRef} role="alert" tabIndex={-1} className="rounded-lg border border-status-cancelled/40 p-3 text-sm text-status-cancelled focus:ring-2 focus:ring-signal-500">{error}</p>}
      <Field label={t('adminShopNote')} hint={t('adminShopNoteHint')} error={noteError}>{(id, describedBy) => <textarea id={id} className={`${shopControl} min-h-24 resize-y`} aria-invalid={Boolean(noteError)} aria-describedby={describedBy} maxLength={300} disabled={mutation.isPending} value={note} onChange={(event) => setNote(event.target.value)} />}</Field>
    </form>
  </Modal>;
}
