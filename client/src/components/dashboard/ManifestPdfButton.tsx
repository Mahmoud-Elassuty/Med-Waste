import { useState } from 'react';
import { Button } from '../ui/Button';
import { downloadManifestPdf } from '../../lib/api';

export function ManifestPdfButton({ number, role, label, mockCaption }: { number: string; role: 'customer' | 'admin'; label: string; mockCaption?: string }) {
  const mockMode = import.meta.env.VITE_USE_MOCK === 'true' || (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK !== 'false');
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
    <Button type="button" variant="outline" disabled={busy || mockMode} onClick={() => void download()}>{label}</Button>
    {mockMode && mockCaption && <span className="text-xs text-slate-500">{mockCaption}</span>}
    {error && <span role="alert" className="text-xs text-status-missed">Unable to download PDF. Please try again.</span>}
  </span>;
}
