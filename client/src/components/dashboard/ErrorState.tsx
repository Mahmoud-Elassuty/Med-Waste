import { faRotateRight } from '@fortawesome/free-solid-svg-icons';
import { Button } from '../ui/Button';
import { t } from '../../lib/i18n';

export function ErrorState({ title, description, retryLabel = t('customerRetry'), onRetry }: { title: string; description: string; retryLabel?: string; onRetry: () => void }) {
  return <section role="alert" className="grid justify-items-center gap-4 rounded-2xl border border-status-missed/25 bg-white p-8 text-center shadow-sm sm:p-10">
    <h2 className="font-display text-2xl font-semibold text-ink-900">{title}</h2>
    <p className="max-w-lg text-sm leading-6 text-slate-500">{description}</p>
    <Button type="button" variant="outline" size="md" leadingIcon={faRotateRight} onClick={onRetry}>{retryLabel}</Button>
  </section>;
}
