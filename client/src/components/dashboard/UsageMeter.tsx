import { formatKg } from '../../lib/customer/format';
import { usageLevel } from '../../lib/customer/logic';
import { t } from '../../lib/i18n';

export function UsageMeter({ usedKg, includedKg, label = t('customerUsageMeterLabel') }: { usedKg: number; includedKg: number; label?: string }) {
  const level = usageLevel(usedKg, includedKg);
  const safeMaximum = Math.max(includedKg, 1);
  const percentage = includedKg > 0 ? Math.max(0, (usedKg / includedKg) * 100) : 0;
  const visualPercentage = Math.min(100, percentage);
  const valueNow = includedKg > 0 ? Math.max(0, Math.min(usedKg, includedKg)) : 0;
  const barColor = level === 'over' ? 'bg-waste-infectious' : level === 'high' ? 'bg-signal-500' : 'bg-teal-500';
  const valueText = level === 'over'
    ? t('customerUsageOverText').replace('{used}', formatKg(usedKg)).replace('{included}', formatKg(includedKg)).replace('{over}', formatKg(usedKg - includedKg))
    : t('customerUsageWithinText').replace('{used}', formatKg(usedKg)).replace('{included}', formatKg(includedKg));

  return <div className="grid gap-2">
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={safeMaximum} aria-valuenow={valueNow} aria-valuetext={valueText} className="h-3 overflow-hidden rounded-full bg-mist-100">
      <div aria-hidden="true" className={`h-full rounded-full motion-safe:transition-[width] motion-safe:duration-500 motion-reduce:transition-none ${barColor}`} style={{ width: `${visualPercentage}%` }} />
    </div>
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-slate-500">
      <span>{valueText}</span>
      {level === 'high' && <span className="font-medium text-ink-900">{t('customerUsageHigh')}</span>}
      {level === 'over' && <span className="font-semibold text-waste-infectious">{t('customerUsageOverBy').replace('{kg}', formatKg(usedKg - includedKg))}</span>}
    </div>
  </div>;
}
