import { useState } from 'react';
import { Link } from 'react-router-dom';
import { faArrowRight, faBoxOpen, faCircleInfo } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { AppIconAlternate, AppIconPrimary, Logo, LogoMark } from '../../components/brand';
import { Navbar } from '../../components/brand/Navbar';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardFooter, CardHeader } from '../../components/ui/Card';
import { Checkbox } from '../../components/ui/Checkbox';
import { RiskBadge, StatusChip, WasteChip } from '../../components/ui/Chips';
import { Container } from '../../components/ui/Container';
import { DateInput } from '../../components/ui/DateInput';
import { EmptyState } from '../../components/ui/EmptyState';
import { Eyebrow } from '../../components/ui/Eyebrow';
import { Input } from '../../components/ui/Input';
import { Modal, Drawer } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { Spinner } from '../../components/ui/Spinner';
import { Stepper } from '../../components/ui/Stepper';
import { Table } from '../../components/ui/Table';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../components/ui/Toast';
import { PICKUP_STATUSES, WASTE_TYPES } from '@medwaste/shared';
import { t, type TranslationKey } from '../../lib/i18n';

const brandSwatches = [
  { label: 'tokenInk', color: 'bg-ink-900' }, { label: 'tokenTeal700', color: 'bg-teal-700' },
  { label: 'tokenTeal500', color: 'bg-teal-500' }, { label: 'tokenMist', color: 'bg-mist-100' },
  { label: 'tokenWhite', color: 'bg-white-50' }, { label: 'tokenSlate', color: 'bg-slate-500' },
  { label: 'tokenSignal', color: 'bg-signal-500' },
] as const;
const wasteSwatches = [
  { label: 'wasteInfectious', color: 'bg-waste-infectious' }, { label: 'wasteSharps', color: 'bg-waste-sharps' },
  { label: 'wastePathological', color: 'bg-waste-pathological' }, { label: 'wastePharmaceutical', color: 'bg-waste-pharmaceutical' },
  { label: 'wasteChemical', color: 'bg-waste-chemical' }, { label: 'wasteGeneral', color: 'bg-waste-general' },
] as const;
const demoRows = [{ key: 'a', label: 'samplePickup' as const }, { key: 'b', label: 'sampleManifest' as const }];
const emptyRows: typeof demoRows = [];
const layoutPreviews = [
  { to: '/', label: 'layoutPublic' }, { to: '/app/dashboard', label: 'layoutCustomer' },
  { to: '/driver', label: 'layoutDriver' }, { to: '/admin/overview', label: 'layoutAdmin' },
] as const;

/** Numbered living reference for brand assets and the shared UI library. */
export function Styleguide() {
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSide, setDrawerSide] = useState<'left' | 'right' | 'bottom'>('right');
  const toast = useToast();
  return <div className="bg-white-50 pb-16 text-ink-900">
    <Container className="py-12 sm:py-16">
      <Eyebrow>01 / {t('sectionBrand')}</Eyebrow>
      <div className="mb-8 mt-3 grid gap-4 md:grid-cols-2 md:items-end"><h1 className="font-display text-4xl leading-tight sm:text-5xl">{t('styleguideTitle')}</h1><p className="max-w-lg text-sm leading-6 text-slate-500">{t('typeSampleBody')}</p></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid min-h-64 content-center justify-items-center gap-5 rounded-3xl border border-mist-100 bg-white p-8 shadow-sm"><Eyebrow>On light</Eyebrow><Logo size="lg" tone="onLight" /><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500">{t('tagline')}</p></div>
        <div className="grid min-h-64 content-center justify-items-center gap-5 rounded-3xl bg-ink-900 p-8"><Eyebrow className="text-signal-500">On dark</Eyebrow><Logo size="lg" tone="onDark" /><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-signal-500">{t('tagline')}</p></div>
        <div className="grid min-h-64 content-center justify-items-center gap-5 rounded-3xl bg-ink-900 p-8"><Eyebrow className="text-signal-500">Reverse / card B</Eyebrow><Logo variant="reverse" size="lg" /><p className="font-mono text-[10px] uppercase tracking-[0.2em] text-signal-500">{t('tagline')}</p></div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="grid justify-items-center gap-3 p-6"><AppIconPrimary className="h-24 w-24" /><Eyebrow>{t('appIconPrimary')}</Eyebrow></Card>
        <Card className="grid justify-items-center gap-3 p-6"><AppIconAlternate className="h-24 w-24" /><Eyebrow>{t('appIconAlternate')}</Eyebrow></Card>
        <Card className="grid justify-items-center gap-4 p-6"><Eyebrow>Favicon · simplified</Eyebrow><div className="flex items-center gap-5"><img src="/favicon.svg" width="16" height="16" alt="MedWaste favicon at 16 pixels" /><img src="/favicon.svg" width="32" height="32" alt="MedWaste favicon at 32 pixels" /></div><div className="flex items-center gap-3"><LogoMark simplified className="h-4 w-4 text-signal-500" /><LogoMark simplified className="h-5 w-5 text-signal-500" /><LogoMark className="h-8 w-8 text-ink-900" /></div></Card>
        <Card className="grid justify-items-center gap-3 bg-ink-900 p-6"><LogoMark simplified className="h-12 w-12 text-signal-500" /><Eyebrow className="text-signal-500">Simplified mark</Eyebrow></Card>
      </div>
    </Container>

    <section className="border-y border-mist-100 bg-white py-12 sm:py-16">
      <Container><Eyebrow>02 / {t('sectionNav')}</Eyebrow><h2 className="mb-6 mt-3 font-display text-3xl">{t('navTransparent')}</h2>
        <div className="relative min-h-24 overflow-hidden rounded-2xl bg-ink-900"><div className="absolute inset-0 bg-ink-900" /><Navbar hasHero previewState="transparent" /></div>
        <div className="mt-4 overflow-hidden rounded-2xl border border-mist-100 bg-white"><Navbar previewState="solid" /></div>
        <p className="mt-3 text-xs text-slate-500">{t('navSolid')} · {t('stateFocus')}</p>
      </Container>
    </section>

    <Container className="py-12 sm:py-16">
      <section><Eyebrow>03 / {t('styleguideColors')}</Eyebrow><h2 className="mb-6 mt-3 font-display text-3xl">{t('styleguideColors')}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">{brandSwatches.map((swatch) => <Swatch key={swatch.label} label={t(swatch.label)} color={swatch.color} />)}</div>
        <Card className="mt-5 p-5"><Eyebrow>{t('sectionChips')}</Eyebrow><div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">{wasteSwatches.map((swatch) => <div key={swatch.label} className="grid gap-2"><span className={`h-2 rounded-full ${swatch.color}`} /><span className="text-xs font-semibold">{t(swatch.label)}</span></div>)}</div></Card>
        <div className="mt-4 flex flex-wrap gap-2">{PICKUP_STATUSES.map((status) => <StatusChip key={status} status={status} />)}</div>
      </section>

      <section className="mt-16"><Eyebrow>04 / {t('sectionType')}</Eyebrow><h2 className="mb-6 mt-3 font-display text-3xl">{t('sectionType')}</h2>
        <div className="grid gap-4 md:grid-cols-3"><Card className="grid content-center gap-3 p-6"><Eyebrow>{t('typeFraunces')}</Eyebrow><p className="font-display text-4xl">{t('typeSampleHeadline')}</p></Card><Card className="grid content-center gap-3 p-6"><Eyebrow>{t('typeManrope')}</Eyebrow><p className="font-sans text-base leading-7">{t('typeSampleBody')}</p></Card><Card className="grid content-center gap-3 bg-ink-900 p-6"><Eyebrow className="text-signal-500">{t('typeMono')}</Eyebrow><p className="font-mono text-sm text-signal-500">{t('sampleId')}</p></Card></div>
      </section>

      <section className="mt-16"><Eyebrow>05 / {t('sectionComponents')}</Eyebrow><h2 className="mb-6 mt-3 font-display text-3xl">{t('sectionComponents')}</h2>
        <Card className="mb-6 p-5 sm:p-7"><CardHeader className="!px-0 !pt-0"><h3 className="font-display text-2xl">{t('sectionButtons')}</h3></CardHeader><CardBody className="!px-0"><p className="mb-4 text-xs text-slate-500">{t('previewHover')} · {t('stateFocus')}</p><div className="flex flex-wrap items-center gap-3">{(['primary', 'secondary', 'outline', 'ghost'] as const).map((variant) => <Button key={variant} variant={variant}>{t(`button${variant.slice(0, 1).toUpperCase()}${variant.slice(1)}` as TranslationKey)}</Button>)}<div className="rounded-xl bg-ink-900 p-3"><Button variant="glass">{t('buttonGlass')}</Button></div><Button size="sm" disabled>{t('stateDisabled')}</Button><Button size="lg" leadingIcon={faArrowRight}>{t('previewAction')}</Button><Button loading>{t('stateLoading')}</Button><Button to="/app/dashboard">{t('routeLink')}</Button><Button href="#footer-contact" variant="outline">{t('externalLink')}</Button><Button asChild variant="ghost"><Link to="/app/dashboard">{t('navDashboard')}</Link></Button></div></CardBody><CardFooter className="!px-0 text-xs text-slate-500">{t('mobilePreviewNote')}</CardFooter></Card>

        <Card className="mb-6 p-5 sm:p-7"><h3 className="mb-5 font-display text-2xl">{t('sectionForm')}</h3><div className="grid gap-5 md:grid-cols-2"><Input label={t('previewContact')} hint={t('previewFieldHint')} placeholder={t('previewName')} /><Input label={t('previewContact')} required error={t('stateError')} defaultValue="" /><Input label={t('previewDisabled')} disabled defaultValue={t('previewDisabled')} /><Textarea label={t('previewContact')} hint={t('sampleHint')} /><Select label={t('previewContact')} defaultValue="infectious"><option value="infectious">{t('wasteInfectious')}</option>{WASTE_TYPES.slice(1).map((type) => <option key={type} value={type}>{t(`waste${type.charAt(0).toUpperCase()}${type.slice(1)}` as 'wasteGeneral')}</option>)}</Select><DateInput label={t('previewContact')} /><Checkbox label={t('labelRequired')} hint={t('sampleHint')} /></div></Card>

        <Card className="mb-6 p-5 sm:p-7"><h3 className="mb-5 font-display text-2xl">{t('sectionChips')}</h3><div className="flex flex-wrap items-center gap-3">{WASTE_TYPES.map((type) => <WasteChip key={type} type={type} />)}<RiskBadge level="high" /><RiskBadge level="medium" /><RiskBadge level="low" /></div></Card>

        <div className="mb-6 grid gap-4 md:grid-cols-2"><Card interactive><CardHeader><h3 className="font-display text-2xl">{t('previewCard')}</h3></CardHeader><CardBody><p className="text-sm text-slate-500">{t('previewCardBody')}</p></CardBody><CardFooter><Button size="sm" trailingIcon={faArrowRight}>{t('previewAction')}</Button></CardFooter></Card><Card className="p-5"><h3 className="mb-3 font-display text-2xl">{t('sectionProgress')}</h3><Stepper steps={[{ label: t('stepPickup'), state: 'done' }, { label: t('stepManifest'), state: 'current' }, { label: t('stepComplete'), state: 'upcoming' }, { label: t('stepFailed'), state: 'failed' }]} /><div className="mt-5"><Stepper orientation="vertical" steps={[{ label: t('stepPickup'), state: 'done' }, { label: t('stepManifest'), state: 'current' }]} /></div></Card></div>

        <Card className="mb-6 p-5 sm:p-7"><h3 className="mb-5 font-display text-2xl">{t('sectionTable')}</h3><Table columns={[{ key: 'label', label: t('tableEmptyHeader'), render: (row) => t(row.label) }]} rows={demoRows} rowKey={(row) => row.key} stickyHeader /><p className="mb-2 mt-6 text-sm font-semibold">{t('tableLoading')}</p><Table columns={[{ key: 'label', label: t('tableEmptyHeader') }]} rows={emptyRows} rowKey={(row) => row.key} loading /><p className="mb-2 mt-6 text-sm font-semibold">{t('tableEmpty')}</p><Table columns={[{ key: 'label', label: t('tableEmptyHeader') }]} rows={emptyRows} rowKey={(row) => row.key} /></Card>

        <Card className="mb-6 p-5 sm:p-7"><h3 className="mb-5 font-display text-2xl">{t('sectionOverlays')}</h3><div className="flex flex-wrap gap-3"><Button onClick={() => setModalOpen(true)}>{t('modalOpen')}</Button><Button variant="outline" onClick={() => { setDrawerSide('left'); setDrawerOpen(true); }}>{t('drawerLeft')}</Button><Button variant="outline" onClick={() => { setDrawerSide('right'); setDrawerOpen(true); }}>{t('drawerRight')}</Button><Button variant="outline" onClick={() => { setDrawerSide('bottom'); setDrawerOpen(true); }}>{t('drawerBottom')}</Button><Button variant="secondary" onClick={() => toast.success()}>{t('toastSuccess')}</Button><Button variant="outline" onClick={() => toast.error()}>{t('toastError')}</Button><Button variant="ghost" onClick={() => toast.info()}>{t('previewToast')}</Button></div><Modal open={modalOpen} onOpenChange={setModalOpen} title={t('modalTitle')} description={t('sampleModalBody')} footer={<Button onClick={() => setModalOpen(false)}>{t('modalFooterAction')}</Button>}>{t('sampleModalBody')}</Modal><Drawer open={drawerOpen} onOpenChange={setDrawerOpen} title={t('drawerTitle')} side={drawerSide}>{t('previewDrawer')}</Drawer></Card>

        <Card className="mb-6 p-5 sm:p-7"><h3 className="mb-5 font-display text-2xl">{t('sectionUtilities')}</h3><div className="grid gap-8 md:grid-cols-2"><EmptyState icon={faBoxOpen} title={t('emptyTitle')} description={t('emptyDescription')} action={<Button size="sm">{t('previewEmptyAction')}</Button>} /><div className="grid content-start gap-3"><p className="text-sm font-semibold">{t('previewLoading')}</p><Skeleton shape="text" className="w-2/3" /><Skeleton className="h-24 w-full" /><Skeleton shape="circle" className="h-12 w-12" /><Spinner /><Eyebrow>{t('sectionBrand')}</Eyebrow><Container className="rounded-xl bg-mist-100 py-3 text-center text-xs">{t('layoutPublic')}</Container><FontAwesomeIcon aria-hidden="true" icon={faCircleInfo} className="text-teal-700" /></div></div></Card>
      </section>

      <section className="mt-16"><Eyebrow>06 / {t('sectionLayouts')}</Eyebrow><h2 className="mb-6 mt-3 font-display text-3xl">{t('sectionLayouts')}</h2><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{layoutPreviews.map(({ to, label }) => <Link key={to} to={to} className="rounded-2xl border border-mist-100 bg-white p-5 text-sm font-semibold text-teal-700 hover:border-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500">{t(label)}<span aria-hidden="true" className="ml-2">→</span></Link>)}</div><p className="mt-5 rounded-2xl bg-mist-100 p-4 text-sm text-ink-900">{t('mobilePreviewNote')}</p></section>
    </Container>
  </div>;
}

function Swatch({ label, color }: { label: string; color: string }) {
  return <Card className="overflow-hidden"><div className={`h-16 ${color}`} /><p className="p-3 text-xs font-semibold">{label}</p></Card>;
}
