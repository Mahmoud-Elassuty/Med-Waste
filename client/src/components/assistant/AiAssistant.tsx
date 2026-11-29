import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUp, faBookOpen, faImage, faPaperclip, faRobot, faTrashCan, faWandMagicSparkles, faXmark } from '@fortawesome/free-solid-svg-icons';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { ApiError, api } from '../../lib/api';

type Message = { role: 'user' | 'assistant'; content: string; imageDataUrl?: string };
const faqs = [
  { question: 'Where do used needles go?', answer: 'Straight into a rigid sharps container. Never put them in a bag.' },
  { question: 'What about blood-soiled gauze?', answer: 'Separate it as infectious waste in a labeled, tear-resistant bag.' },
  { question: 'Where do expired medicines go?', answer: 'In a closed, labeled pharmaceutical-waste container. Never pour them down a drain.' },
  { question: 'Can I mix waste in one bin?', answer: 'No. Separate waste where it is produced and follow your facility’s rules.' },
];

export function AiLauncher() {
  const enabled = import.meta.env.VITE_FEATURE_AI !== 'false';
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'chat' | 'create'>('chat');
  const [available, setAvailable] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imagePrompt, setImagePrompt] = useState('');
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    void api<{ available: boolean }>('/assistant/status').then((status) => setAvailable(status.available)).catch(() => setAvailable(false));
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: reducedMotion ? 'instant' : 'smooth' }); }, [messages, error, reducedMotion]);

  const send = async (question: string) => {
    const text = question.trim() || (selectedImage ? 'What does this image show about waste handling?' : '');
    if (!text || busy || available !== true) return;
    const next: Message[] = [...messages, { role: 'user', content: text, imageDataUrl: selectedImage ?? undefined }];
    setMessages(next);
    setDraft('');
    setSelectedImage(null);
    setError('');
    setBusy(true);
    try {
      const result = await api<{ answer: string }>('/assistant', { method: 'POST', body: JSON.stringify({
        messages: next.slice(-8).map(({ role, content }) => ({ role, content })),
        imageDataUrl: selectedImage ?? undefined,
      }) });
      setMessages((current) => [...current, { role: 'assistant', content: result.answer }]);
    } catch (cause) {
      setError(cause instanceof ApiError && cause.code === 'ASSISTANT_CREDITS_REQUIRED'
        ? 'The AI account needs inference credits. You can still use the quick answers and waste guide.'
        : cause instanceof ApiError && cause.code === 'ASSISTANT_VISION_PROVIDER_UNAVAILABLE'
          ? 'Photo analysis needs an enabled provider for GLM-4.5V in your Hugging Face settings.'
          : cause instanceof ApiError && cause.code === 'ASSISTANT_KEY_INVALID'
            ? 'The xAI API key was rejected. Ask the site administrator to update it.'
          : 'I could not reach the assistant. Please use the waste guide and try again later.');
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  };

  const attachImage = async (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1_500_000) {
      setError('Choose a PNG, JPG, or WebP image smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') { setSelectedImage(reader.result); setError(''); } };
    reader.onerror = () => setError('Could not open this image.');
    reader.readAsDataURL(file);
  };

  const generateImage = async (event: FormEvent) => {
    event.preventDefault();
    if (imagePrompt.trim().length < 3 || imageBusy || !available) return;
    setImageBusy(true);
    setGeneratedImage(null);
    setError('');
    try {
      const result = await api<{ imageDataUrl: string }>('/assistant/image', { method: 'POST', body: JSON.stringify({ prompt: imagePrompt.trim() }) });
      setGeneratedImage(result.imageDataUrl);
    } catch (cause) {
      setError(cause instanceof ApiError && cause.code === 'ASSISTANT_CREDITS_REQUIRED'
        ? 'The AI account needs credits to generate images.'
        : cause instanceof ApiError && cause.code === 'ASSISTANT_KEY_INVALID'
          ? 'The xAI API key was rejected. Ask the site administrator to update it.'
        : 'Image generation is unavailable right now. Please try again later.');
    } finally { setImageBusy(false); }
  };

  const submit = (event: FormEvent) => { event.preventDefault(); void send(draft); };
  const clearChat = () => { setMessages([]); setDraft(''); setSelectedImage(null); setImagePrompt(''); setGeneratedImage(null); setError(''); setOpenFaq(null); inputRef.current?.focus(); };

  if (!enabled) return null;
  return <>
    {!open && <button type="button" onClick={() => setOpen(true)} aria-label="Open AI assistant" className="ai-launcher fixed z-40 grid h-14 w-14 place-items-center rounded-full border border-white/30 bg-ink-900 text-signal-500 shadow-[0_14px_36px_rgba(10,31,38,0.3)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(10,31,38,0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2 motion-reduce:transform-none"><FontAwesomeIcon icon={faRobot} aria-hidden="true" /></button>}
    <AnimatePresence>
      {open && <m.section role="dialog" aria-modal="false" aria-label="MedWaste AI assistant" initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reducedMotion ? undefined : { opacity: 0, y: 12, scale: 0.98 }} transition={{ duration: reducedMotion ? 0 : 0.25 }} className="fixed inset-0 z-[80] flex flex-col overflow-hidden bg-white shadow-[0_24px_80px_rgba(10,31,38,0.3)] sm:inset-auto sm:bottom-6 sm:right-6 sm:h-[min(650px,calc(100dvh-3rem))] sm:w-[min(420px,calc(100vw-3rem))] sm:rounded-3xl sm:border sm:border-mist-100">
        <header className="flex items-center gap-3 bg-ink-900 px-5 py-4 text-white">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-signal-500 text-ink-900"><FontAwesomeIcon icon={faRobot} aria-hidden="true" /></span>
          <div className="min-w-0 flex-1"><h2 className="font-display text-lg font-semibold">MedWaste assistant</h2><p className="text-xs text-white/65">Ask about the waste guide</p></div>
          {(messages.length > 0 || generatedImage) && <button type="button" onClick={clearChat} disabled={busy || imageBusy} aria-label="Clear chat" title="Clear chat" className="grid h-10 w-10 place-items-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 disabled:cursor-not-allowed disabled:opacity-40"><FontAwesomeIcon icon={faTrashCan} aria-hidden="true" /></button>}
          <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" className="grid h-10 w-10 place-items-center rounded-full text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"><FontAwesomeIcon icon={faXmark} aria-hidden="true" /></button>
        </header>
        <div className="grid grid-cols-2 gap-1 border-b border-mist-100 bg-white p-2 text-sm font-semibold">
          <button type="button" aria-pressed={mode === 'chat'} onClick={() => { setMode('chat'); setError(''); }} className={`rounded-xl px-3 py-2 transition-colors ${mode === 'chat' ? 'bg-teal-700 text-white' : 'text-teal-700 hover:bg-teal-700/5'}`}>Ask &amp; analyze</button>
          <button type="button" aria-pressed={mode === 'create'} onClick={() => { setMode('create'); setError(''); }} className={`rounded-xl px-3 py-2 transition-colors ${mode === 'create' ? 'bg-teal-700 text-white' : 'text-teal-700 hover:bg-teal-700/5'}`}><FontAwesomeIcon icon={faWandMagicSparkles} aria-hidden="true" className="mr-2" />Create image</button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto bg-gradient-to-b from-white to-white-50 px-4 py-5" aria-live="polite" aria-relevant="additions text">
          {mode === 'chat' ? <>
          <div className="max-w-[90%] rounded-2xl rounded-tl-sm border border-mist-100 bg-white p-4 text-sm leading-6 text-ink-900 shadow-sm">Hi! I can help you explore the MedWaste waste guide. What would you like to know?</div>
          {available === null && <p className="text-center text-xs text-slate-500">Connecting to the assistant…</p>}
          {available === false && <div role="status" className="rounded-2xl border border-teal-700/20 bg-teal-700/5 p-4 text-sm leading-6 text-ink-900">The assistant is unavailable right now. The waste guide is still available.</div>}
          {(messages.length === 0 || error) && <div className="space-y-2" aria-label="Frequently asked questions">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Quick answers</p>
            {faqs.map((faq, index) => <div key={faq.question} className="overflow-hidden rounded-xl border border-mist-100 bg-white">
              <button type="button" aria-expanded={openFaq === index} onClick={() => setOpenFaq(openFaq === index ? null : index)} className="w-full px-3 py-2 text-left text-sm font-medium text-ink-900 transition-colors hover:bg-teal-700/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-700">{faq.question}</button>
              {openFaq === index && <p className="border-t border-mist-100 px-3 py-2 text-xs leading-5 text-slate-600">{faq.answer}</p>}
            </div>)}
          </div>}
          {messages.map((message, index) => <div key={index} className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'ml-auto rounded-tr-sm bg-teal-700 text-white' : 'rounded-tl-sm border border-mist-100 bg-white text-ink-900 shadow-sm'}`}>{message.imageDataUrl && <img src={message.imageDataUrl} alt="Attached waste item" className="mb-2 max-h-40 rounded-lg object-contain" />}{message.content}</div>)}
          {busy && <p role="status" className="text-xs text-slate-500">Thinking…</p>}
          </> : <>
            <div className="rounded-2xl border border-mist-100 bg-white p-4 text-sm leading-6 text-ink-900 shadow-sm"><FontAwesomeIcon icon={faImage} aria-hidden="true" className="mr-2 text-teal-700" />Create a non-graphic educational image about medical waste safety.</div>
            {imageBusy && <p role="status" className="text-sm text-slate-500">Creating your image…</p>}
            {generatedImage && <div className="space-y-3"><img src={generatedImage} alt={`Generated illustration: ${imagePrompt}`} className="w-full rounded-2xl border border-mist-100" /><a href={generatedImage} download={`medwaste-illustration.${generatedImage.startsWith('data:image/jpeg') ? 'jpg' : generatedImage.startsWith('data:image/webp') ? 'webp' : 'png'}`} className="inline-flex rounded-full bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700/90">Download image</a></div>}
          </>}
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div ref={endRef} />
        </div>
        <div className="border-t border-mist-100 bg-white p-4">
          {mode === 'chat' ? <>
          <Link to="/waste-guide" onClick={() => setOpen(false)} className="mb-3 inline-flex items-center gap-2 text-xs font-semibold text-teal-700 underline-offset-2 hover:underline"><FontAwesomeIcon icon={faBookOpen} aria-hidden="true" />Read the full waste guide</Link>
          {selectedImage && <div className="mb-2 flex items-center gap-2 rounded-xl bg-teal-700/5 p-2"><img src={selectedImage} alt="Ready to attach" className="h-10 w-10 rounded-md object-cover" /><span className="min-w-0 flex-1 text-xs text-teal-700">Image ready to analyze</span><button type="button" onClick={() => setSelectedImage(null)} aria-label="Remove attached image" className="grid h-8 w-8 place-items-center rounded-full text-teal-700 hover:bg-teal-700/10"><FontAwesomeIcon icon={faXmark} aria-hidden="true" /></button></div>}
          <form onSubmit={submit} className="assistant-composer flex items-end gap-2 rounded-2xl border border-teal-700/15 bg-teal-700/[0.035] p-2 shadow-sm transition-[border-color,box-shadow] focus-within:border-teal-700/60 focus-within:shadow-[0_0_0_3px_rgba(17,107,101,0.08)]">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} onChange={(event) => { void attachImage(event.target.files?.[0]); event.target.value = ''; }} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={!available || busy} aria-label="Attach image" title="Attach image" className="grid h-11 w-9 shrink-0 place-items-center rounded-lg text-teal-700 transition-colors hover:bg-teal-700/10 disabled:cursor-not-allowed disabled:opacity-40"><FontAwesomeIcon icon={faPaperclip} aria-hidden="true" /></button>
            <textarea ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(draft); } }} maxLength={600} rows={2} disabled={!available || busy} aria-label="Your question" placeholder="Ask a question about waste…" className="max-h-24 min-h-11 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-ink-900 outline-none placeholder:text-slate-500 disabled:cursor-not-allowed" />
            <button type="submit" disabled={(!draft.trim() && !selectedImage) || !available || busy} aria-label="Send question" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-signal-500 text-ink-900 shadow-[0_5px_12px_rgba(247,196,42,0.18)] transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-signal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"><FontAwesomeIcon icon={faArrowUp} aria-hidden="true" /></button>
          </form>
          <p className="mt-2 text-center text-[10px] leading-4 text-slate-500">Guidance is informational. Do not share patient details or photos of people.</p>
          </> : <form onSubmit={(event) => { void generateImage(event); }} className="space-y-3">
            <label htmlFor="assistant-image-prompt" className="text-xs font-semibold text-teal-700">Describe the illustration</label>
            <textarea id="assistant-image-prompt" value={imagePrompt} onChange={(event) => setImagePrompt(event.target.value)} maxLength={240} rows={3} disabled={!available || imageBusy} placeholder="e.g. Safe sharps disposal in a clinic" className="assistant-image-prompt w-full resize-none rounded-xl border border-teal-700/20 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-slate-500 focus-visible:border-teal-700 disabled:opacity-50" />
            <button type="submit" disabled={imagePrompt.trim().length < 3 || !available || imageBusy} className="w-full rounded-xl bg-signal-500 px-4 py-3 text-sm font-semibold text-ink-900 transition-colors hover:bg-signal-400 disabled:cursor-not-allowed disabled:opacity-50">{imageBusy ? 'Creating…' : 'Create image'}</button>
            <p className="text-center text-[10px] text-slate-500">For education only. Image generation may use paid API credits.</p>
          </form>}
        </div>
      </m.section>}
    </AnimatePresence>
  </>;
}
