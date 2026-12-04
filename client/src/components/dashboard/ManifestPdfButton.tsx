import { useState } from 'react';
import { Button } from '../ui/Button';
import { downloadManifestPdf } from '../../lib/api';
import { t } from '../../lib/i18n';

export function ManifestPdfButton({ number, role, label }: { number: string; role: 'customer' | 'admin'; label: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const download = async () => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try { await downloadManifestPdf(number, role); }
    catch { setError(true); }
    finally { setBusy(false); }
  };
  return <span className="grid justify-items-start gap-1">
    <Button type="button" variant="outline" disabled={busy} onClick={() => void download()}>{label}</Button>
    {error && <span role="alert" className="text-xs text-status-missed">{t('manifestPdfError')}</span>}
  </span>;
}
