import { useEffect, useRef, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { adminProductInputSchema, egpToPiasters, piastersToEgp, WASTE_TYPES, type Product, type ProductCategory, type WasteType } from '@medwaste/shared';
import { Drawer, Modal } from '../../../../components/ui/Modal';
import { Button } from '../../../../components/ui/Button';
import { Field } from '../../../../components/ui/Field';
import { useToast } from '../../../../components/ui/Toast';
import { StreamChip } from '../../../../components/dashboard';
import { ProductImage } from '../../../../components/shop/ShopProductCard';
import { useDeleteAdminProduct, useSaveAdminProduct } from '../../../../hooks/useAdminShop';
import { ApiError } from '../../../../lib/api';
import { adminCategories, categoryLabels, productImageWarning, streamLabels, validateProductImage } from '../../../../lib/admin/shop';
import { t, type TranslationKey } from '../../../../lib/i18n';
import { shopControl, useDialogFocusReturn, VisibilitySwitch } from './ShopShared';

const fieldMessages: Record<string, TranslationKey> = { name: 'adminShopNameError', sku: 'adminShopSkuError', description: 'adminShopDescriptionError', wasteTypes: 'adminShopStreamsError', pricePiasters: 'adminShopPriceError', stock: 'adminShopStockError', images: 'adminShopImageReadError' };

export function ProductDrawer({ product, onClose }: { product?: Product; onClose: () => void }) {
  useDialogFocusReturn();
  const initial = { name: product?.name ?? '', sku: product?.sku ?? '', description: product?.description ?? '', category: product?.category ?? 'containers', wasteTypes: product?.wasteTypes ?? [] as WasteType[], price: product ? String(piastersToEgp(product.pricePiasters)) : '', stock: product ? String(product.stock) : '0', images: product?.images ?? [], isActive: product?.isActive ?? true };
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState('');
  const [fileName, setFileName] = useState(() => {
    const image = product?.images[0];
    if (!image) return '';
    return image.startsWith('data:') ? t('adminShopImageExisting') : image.split('/').at(-1) ?? '';
  });
  const [imageError, setImageError] = useState('');
  const [imageWarning, setImageWarning] = useState(false);
  const [reading, setReading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const summaryRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imageSequence = useRef(0);
  const save = useSaveAdminProduct();
  const remove = useDeleteAdminProduct();
  const toast = useToast();
  const pending = save.isPending || remove.isPending;
  const dirty = JSON.stringify(initial) !== JSON.stringify(values);
  useEffect(() => () => { imageSequence.current += 1; }, []);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const close = () => { if (!pending && (!dirty || window.confirm(t('adminShopUnsaved')))) onClose(); };
  const set = <K extends keyof typeof values>(key: K, value: typeof values[K]) => setValues((current) => ({ ...current, [key]: value }));
  const report = (message: string, fieldErrors: Record<string, string> = {}) => {
    setErrors(fieldErrors); setSummary(message); window.setTimeout(() => summaryRef.current?.focus(), 0);
  };
  const upload = (file: File | undefined) => {
    if (!file || pending) return;
    const sequence = ++imageSequence.current;
    const error = validateProductImage(file);
    setImageError(error ? t(error) : ''); setImageWarning(false); setReading(false);
    if (error) return;
    setReading(true);
    const reader = new FileReader();
    const fail = () => { if (sequence === imageSequence.current) { setImageError(t('adminShopImageReadError')); setReading(false); } };
    reader.onerror = fail;
    reader.onload = () => {
      if (typeof reader.result !== 'string' || sequence !== imageSequence.current) return;
      const source = reader.result;
      const image = new Image();
      image.onerror = fail;
      image.onload = () => {
        if (sequence !== imageSequence.current) return;
        set('images', [source]); setFileName(file.name);
        setImageWarning(productImageWarning(file.size, image.naturalWidth, image.naturalHeight));
        setReading(false);
      };
      image.src = source;
    };
    reader.readAsDataURL(file);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (pending || reading) return;
    let pricePiasters = 0;
    try { pricePiasters = egpToPiasters(values.price); } catch { /* Shared schema rejects the zero sentinel below. */ }
    const parsed = adminProductInputSchema.safeParse({ name: values.name, sku: values.sku, description: values.description, category: values.category, wasteTypes: values.wasteTypes, pricePiasters,
      stock: values.stock.trim() ? Number(values.stock) : NaN, images: values.images, isActive: values.isActive, isFeatured: product?.isFeatured ?? false,
      slug: product?.slug ?? values.sku.trim().toLowerCase(), ...(product?.specs ? { specs: product.specs } : {}),
    });
    if (!parsed.success || imageError) {
      const fields: Record<string, string> = {};
      if (!parsed.success) for (const issue of parsed.error.issues) { const key = String(issue.path[0]); fields[key] = t(fieldMessages[key] ?? 'adminShopErrorSummary'); }
      if (imageError) fields.images = imageError;
      report(t('adminShopErrorSummary'), fields); return;
    }
    try {
      if (product) {
        const { sku: _sku, ...input } = parsed.data;
        void _sku; // SKU is create-only and must not be sent to the patch endpoint.
        await save.mutateAsync({ id: product.id, input });
      } else await save.mutateAsync({ input: parsed.data });
      toast.success(t('adminShopSaved')); onClose();
    } catch (error) {
      const details = error instanceof ApiError ? error.details as { fieldErrors?: Record<string, string[]> } | undefined : undefined;
      report(t('adminShopSaveError'), details?.fieldErrors?.sku ? { sku: t('adminShopSkuDuplicate') } : {});
    }
  };
  const deleteProduct = async () => {
    if (!product) return;
    try { await remove.mutateAsync(product.id); toast.success(t('adminShopDeleted')); onClose(); }
    catch { setDeleteError(t('adminShopDeleteError')); }
  };
  const textField = (key: 'name' | 'sku' | 'description' | 'price' | 'stock', label: TranslationKey, errorKey = key as string) => <Field label={t(label)} error={errors[errorKey]} hint={key === 'sku' ? t('adminShopSkuHint') : undefined}>
    {(id, describedBy) => key === 'description' ? <><textarea id={id} aria-describedby={describedBy} aria-invalid={Boolean(errors[errorKey])} className={`${shopControl} min-h-24 resize-y`} value={values[key]} maxLength={200} onChange={(event) => set(key, event.target.value)} /><span className="text-right font-mono text-[10px] text-slate-500">{t('adminShopDescriptionCount').replace('{count}', String(values.description.length))}</span></>
      : <input id={id} className={`${shopControl} ${key === 'sku' ? 'font-mono' : ''}`} aria-describedby={describedBy} aria-invalid={Boolean(errors[errorKey])} readOnly={key === 'sku' && Boolean(product)} inputMode={key === 'price' ? 'decimal' : key === 'stock' ? 'numeric' : undefined} autoComplete="off" value={values[key]} onChange={(event) => set(key, event.target.value)} />}
  </Field>;
  return <Drawer open onOpenChange={(open) => { if (!open) close(); }} title={t(product ? 'adminShopEdit' : 'adminShopAdd')} className="flex w-screen flex-col gap-5 p-5 sm:w-[35rem] sm:p-6">
    <Dialog.Description className="sr-only">{t('adminShopSubtitle')}</Dialog.Description>
    <form noValidate onSubmit={(event) => void submit(event)} className="grid min-w-0 gap-5">
      {summary && <div ref={summaryRef} role="alert" tabIndex={-1} className="rounded-xl border border-status-cancelled/40 bg-status-cancelled/10 p-3 text-sm text-ink-900 focus:outline-none focus:ring-2 focus:ring-signal-500"><p className="font-semibold">{summary}</p>{Object.values(errors).map((error, index) => <p key={index} className="mt-1">{error}</p>)}</div>}
      <fieldset disabled={pending} className="grid min-w-0 gap-5 disabled:opacity-60"><legend className="sr-only">{t('adminShopProduct')}</legend>
        {textField('name', 'adminShopName')}{textField('sku', 'adminShopSku')}{textField('description', 'adminShopDescription')}
        <Field label={t('adminShopCategory')}>{(id) => <select id={id} className={shopControl} value={values.category} onChange={(event) => set('category', event.target.value as ProductCategory)}>{[...adminCategories, ...(['cleaning', 'tools'] as const).filter((category) => category === values.category)].map((category) => <option key={category} value={category}>{t(categoryLabels[category])}</option>)}</select>}</Field>
        <fieldset aria-describedby={errors.wasteTypes ? 'product-streams-error' : undefined} aria-invalid={Boolean(errors.wasteTypes)} className="grid min-w-0 gap-2"><legend className="mb-2 text-sm font-semibold">{t('adminShopStreams')}</legend><div className="flex flex-wrap gap-2">{WASTE_TYPES.map((stream) => <label key={stream} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-mist-100 px-3"><input type="checkbox" className="h-4 w-4 accent-teal-700 focus-visible:ring-2 focus-visible:ring-signal-500" checked={values.wasteTypes.includes(stream)} aria-label={t(streamLabels[stream])} onChange={() => set('wasteTypes', values.wasteTypes.includes(stream) ? values.wasteTypes.filter((value) => value !== stream) : [...values.wasteTypes, stream])} /><StreamChip stream={stream} /></label>)}</div>{errors.wasteTypes && <p id="product-streams-error" className="text-xs text-status-cancelled">{errors.wasteTypes}</p>}</fieldset>
        <div className="grid gap-4 sm:grid-cols-2">{textField('price', 'adminShopPriceInput', 'pricePiasters')}{textField('stock', 'adminShopStockInput')}</div>
        <section aria-labelledby="product-image-label" className="grid min-w-0 gap-2"><h3 id="product-image-label" className="text-sm font-semibold">{t('adminShopImage')}</h3>
          <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); upload(event.dataTransfer.files[0]); }} className="grid min-w-0 gap-3 rounded-2xl border border-dashed border-slate-500/50 bg-white-50 p-4">
            {values.images[0] ? <div className="mx-auto aspect-[4/3] w-full max-w-60 overflow-hidden rounded-xl"><ProductImage product={{ sku: values.sku, name: values.name || t('adminShopImage'), slug: '', category: values.category, wasteTypes: values.wasteTypes, price: 0, stock: 0, images: values.images }} fit="contain" /></div> : <p className="text-sm text-slate-500">{t('adminShopImageDrop')}</p>}
            {fileName && <p className="break-all text-xs text-slate-500">{fileName.startsWith('data:') ? t('adminShopImageExisting') : fileName}</p>}
            <input ref={fileRef} type="file" accept="image/webp,image/png,image/jpeg" aria-label={t('adminShopImage')} aria-invalid={Boolean(imageError)} aria-describedby="product-image-hint product-image-feedback" className="sr-only" tabIndex={-1} onChange={(event) => { upload(event.target.files?.[0]); event.target.value = ''; }} />
            <Button variant="outline" type="button" disabled={reading} onClick={() => fileRef.current?.click()}>{t(values.images[0] ? 'adminShopReplace' : 'adminShopBrowse')}</Button>
          </div>
          <p id="product-image-hint" className="text-xs text-slate-500">{t('adminShopImageHint')}</p><div id="product-image-feedback" aria-live="polite">{reading && <p className="text-xs">{t('adminShopImageReading')}</p>}{imageError && <p role="alert" className="text-xs text-status-cancelled">{imageError}</p>}{imageWarning && <p className="rounded-lg bg-status-requested/10 p-2 text-xs text-ink-900">{t('adminShopImageWarning')}</p>}</div>
        </section>
        <div className="flex items-center justify-between gap-3 border-y border-mist-100 py-3"><div><p className="text-sm font-semibold">{t('adminShopVisibleLabel')}</p><p className="mt-1 text-xs text-slate-500">{t('adminShopVisibleHint')}</p></div><VisibilitySwitch checked={values.isActive} name={t('adminShopVisibleLabel')} onChange={() => set('isActive', !values.isActive)} /></div>
      </fieldset>
      <div className="flex flex-wrap justify-end gap-3">{product && <Button type="button" variant="ghost" disabled={pending} className="mr-auto text-status-cancelled" onClick={() => setConfirmDelete(true)}>{t('adminShopDelete')}</Button>}<Button type="button" variant="outline" disabled={pending} onClick={close}>{t('adminShopCancel')}</Button><Button type="submit" loading={save.isPending} disabled={pending || reading}>{t('adminShopSave')}</Button></div>
    </form>
    {confirmDelete && product && <Modal open title={t('adminShopDeleteTitle').replace('{name}', product.name)} description={t('adminShopDeleteDescription')} onOpenChange={(open) => { if (!pending) setConfirmDelete(open); }} footer={<div className="flex flex-wrap justify-end gap-3"><Button variant="outline" disabled={pending} onClick={() => setConfirmDelete(false)}>{t('adminShopCancel')}</Button><Button variant="secondary" className="bg-status-cancelled hover:bg-status-cancelled/90" loading={remove.isPending} disabled={pending} onClick={() => void deleteProduct()}>{t('adminShopDelete')}</Button></div>}>
      {deleteError && <p role="alert" className="text-sm text-status-cancelled">{deleteError}</p>}
    </Modal>}
  </Drawer>;
}
