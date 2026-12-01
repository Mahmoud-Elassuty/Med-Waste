import { LogoMark } from '../brand/LogoMark';
import { t } from '../../lib/i18n';

export function DashboardLoading() {
  return <div role="status" aria-label={t('authLoading')} className="grid min-h-[70svh] place-items-center bg-white-50 px-5">
    <div className="grid justify-items-center gap-4 text-center">
      <span className="relative grid h-16 w-16 place-items-center">
        <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-mist-100 border-t-teal-700 motion-reduce:animate-none" />
        <LogoMark className="h-10 w-10 text-ink-900" />
      </span>
      <span className="text-sm font-medium text-slate-500">{t('authLoading')}</span>
    </div>
  </div>;
}
