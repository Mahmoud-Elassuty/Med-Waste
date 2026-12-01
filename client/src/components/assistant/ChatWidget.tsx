import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUp, faComments, faRotateRight, faXmark } from '@fortawesome/free-solid-svg-icons';
import { ApiError, api } from '../../lib/api';

type ChatMessage = { role: 'user' | 'assistant'; content: string };
const prompts = [
  'What waste collection services do you offer?',
  'How do subscription plans work?',
  'What supplies are available in the shop?',
];

function savedMessages(storageKey: string): ChatMessage[] {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is ChatMessage =>
      item !== null && typeof item === 'object' &&
      (item.role === 'user' || item.role === 'assistant') &&
      typeof item.content === 'string' && item.content.length > 0 && item.content.length <= 1800,
    ).slice(-20);
  } catch { return []; }
}

export function ChatWidget({ storageKey }: { storageKey: string }) {
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() => savedMessages(storageKey));
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef<AbortController | null>(null);
  const [mobileViewport, setMobileViewport] = useState<{ top: number; height: number; keyboardOpen: boolean } | null>(null);

  useEffect(() => {
    try {
      if (messages.length) sessionStorage.setItem(storageKey, JSON.stringify(messages));
      else sessionStorage.removeItem(storageKey);
    } catch { /* The chat still works if storage is blocked. */ }
  }, [messages, storageKey]);

  useEffect(() => {
    if (!open) return;
    if (window.matchMedia('(min-width: 640px)').matches) inputRef.current?.focus();
    let active = true;
    void api<{ available: boolean }>('/chat/status')
      .then((result) => { if (active) setAvailable(result.available); })
      .catch(() => { if (active) setAvailable(false); });
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); launcherRef.current?.focus(); }
    };
    window.addEventListener('keydown', onEscape);
    return () => { active = false; window.removeEventListener('keydown', onEscape); };
  }, [open]);

  useEffect(() => {
    if (!open || !window.visualViewport) return;
    const viewport = window.visualViewport;
    const initialHeight = window.innerHeight;
    const update = () => {
      if (window.matchMedia('(min-width: 640px)').matches) { setMobileViewport(null); return; }
      setMobileViewport({ top: viewport.offsetTop, height: viewport.height, keyboardOpen: viewport.height < initialHeight - 120 });
      window.requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }));
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => { viewport.removeEventListener('resize', update); viewport.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, [open]);

  useEffect(() => {
    if (open) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [open, messages, busy, error]);

  useEffect(() => () => pendingRef.current?.abort(), []);

  const send = async (question: string) => {
    const content = question.trim();
    if (!content || content.length > 1000 || busy || available !== true) return;
    const next: ChatMessage[] = [...messages, { role: 'user' as const, content }].slice(-20);
    const pending = new AbortController();
    pendingRef.current = pending;
    setMessages(next);
    setDraft('');
    setError('');
    setBusy(true);
    try {
      const response = await api<{ answer: string }>('/chat', {
        method: 'POST',
        body: JSON.stringify({ messages: next.slice(-10) }),
        signal: pending.signal,
      });
      if (!pending.signal.aborted) setMessages((current) => [...current, { role: 'assistant' as const, content: response.answer }].slice(-20));
    } catch (cause) {
      if (!pending.signal.aborted) setError(cause instanceof ApiError && cause.code === 'RATE_LIMITED'
        ? 'The assistant is busy. Please try again in a moment.'
        : 'I could not reach the assistant. Please use Contact Us or try again later.');
    } finally {
      if (pendingRef.current === pending) { pendingRef.current = null; setBusy(false); inputRef.current?.focus(); }
    }
  };

  const clearChat = () => {
    pendingRef.current?.abort();
    pendingRef.current = null;
    setBusy(false);
    setMessages([]);
    setDraft('');
    setError('');
    inputRef.current?.focus();
  };
  const submit = (event: FormEvent) => { event.preventDefault(); void send(draft); };
  const onInputKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(draft);
    }
  };

  return <>
    <button ref={launcherRef} type="button" onClick={() => setOpen(true)} tabIndex={open ? -1 : 0} aria-label="Open MedWaste support chat" aria-expanded={open} className={`support-chat-widget fixed bottom-5 end-5 z-[90] grid h-14 w-14 place-items-center rounded-full border border-white/20 bg-ink-900 text-signal-500 shadow-[0_14px_38px_rgba(10,31,38,0.3)] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-[0_18px_42px_rgba(10,31,38,0.4)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500 focus-visible:ring-offset-2 motion-reduce:transform-none sm:bottom-6 sm:end-6 ${open ? 'pointer-events-none opacity-0' : ''}`}>
      <FontAwesomeIcon icon={faComments} aria-hidden="true" className="text-xl" />
    </button>
    {open && <section role="dialog" aria-label="MedWaste customer support chat" aria-modal="false" style={mobileViewport ? { top: mobileViewport.top, height: mobileViewport.height, bottom: 'auto' } : undefined} className="support-chat-widget fixed inset-0 z-[90] flex flex-col overflow-hidden bg-white shadow-[0_24px_70px_rgba(10,31,38,0.25)] sm:inset-auto sm:bottom-6 sm:end-6 sm:h-[min(620px,calc(100dvh-3rem))] sm:w-[min(420px,calc(100vw-3rem))] sm:rounded-3xl sm:border sm:border-mist-100">
      <header className="flex items-center gap-3 bg-ink-900 px-4 py-4 text-white">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-signal-500 text-ink-900"><FontAwesomeIcon icon={faComments} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1"><h2 className="font-display text-lg font-semibold">MedWaste support</h2><p className="text-xs text-white/70">Ask about pickups, plans and supplies</p></div>
        <button type="button" onClick={clearChat} aria-label="New chat" title="New chat" className="grid h-10 w-10 place-items-center rounded-full text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faRotateRight} aria-hidden="true" /></button>
        <button type="button" onClick={() => { setOpen(false); launcherRef.current?.focus(); }} aria-label="Close chat" className="grid h-10 w-10 place-items-center rounded-full text-white/80 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-500"><FontAwesomeIcon icon={faXmark} aria-hidden="true" /></button>
      </header>
      <div ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-gradient-to-b from-white to-white-50 px-4 py-5" aria-live="polite" aria-relevant="additions text">
        <p className="max-w-[88%] self-start rounded-2xl rounded-tl-sm border border-mist-100 bg-white px-4 py-3 text-sm leading-6 text-ink-900 shadow-sm">Hi! I’m the MedWaste assistant. How can I help you today?</p>
        {messages.length === 0 && <div className="flex flex-wrap gap-2" aria-label="Suggested questions">{prompts.map((prompt) => <button key={prompt} type="button" onClick={() => { void send(prompt); }} disabled={available !== true || busy} className="rounded-full border border-teal-700/20 bg-white px-3 py-2 text-start text-xs font-medium leading-5 text-teal-700 transition-colors hover:border-teal-700 hover:bg-teal-700/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:cursor-not-allowed disabled:opacity-50">{prompt}</button>)}</div>}
        {available === null && <p role="status" className="text-xs text-slate-500">Connecting…</p>}
        {available === false && <p role="status" className="rounded-xl border border-mist-100 bg-white px-3 py-2 text-sm text-slate-500">Chat is not available yet. Please use <Link to="/contact" onClick={() => setOpen(false)} className="font-semibold text-teal-700 underline">Contact Us</Link>.</p>}
        {messages.map((message, index) => <p key={`${index}-${message.role}`} dir="auto" className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'self-end rounded-tr-sm bg-teal-700 text-white' : 'self-start rounded-tl-sm border border-mist-100 bg-white text-ink-900 shadow-sm'}`}>{message.content}</p>)}
        {busy && <div role="status" aria-label="Assistant is typing" className="flex w-fit gap-1 self-start rounded-2xl border border-mist-100 bg-white px-4 py-3 shadow-sm"><span className="h-2 w-2 animate-bounce rounded-full bg-teal-700" /><span className="h-2 w-2 animate-bounce rounded-full bg-teal-700 [animation-delay:150ms]" /><span className="h-2 w-2 animate-bounce rounded-full bg-teal-700 [animation-delay:300ms]" /></div>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </div>
      <div className={`shrink-0 border-t border-mist-100 bg-white ${mobileViewport?.keyboardOpen ? 'p-2' : 'p-4'}`}>
        <form onSubmit={submit} className="support-chat-composer flex items-end gap-2 rounded-2xl border border-teal-700/25 bg-white p-2 shadow-sm focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/10">
          <textarea ref={inputRef} dir="auto" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onInputKeyDown} maxLength={1000} rows={2} disabled={available !== true || busy} aria-label="Your message" placeholder="Ask MedWaste a question…" className="max-h-28 min-h-11 flex-1 resize-none bg-transparent px-2 py-2 text-sm text-ink-900 outline-none placeholder:text-slate-500 disabled:cursor-not-allowed" />
          <button type="submit" disabled={!draft.trim() || available !== true || busy} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-signal-500 text-ink-900 transition-colors hover:bg-signal-500/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 disabled:cursor-not-allowed disabled:opacity-50"><FontAwesomeIcon icon={faArrowUp} aria-hidden="true" /></button>
        </form>
        {!mobileViewport?.keyboardOpen && <p className="mt-2 text-center text-[11px] leading-4 text-slate-500">For general guidance only. Don’t share patient details. <Link to="/contact" onClick={() => setOpen(false)} className="font-semibold text-teal-700 underline">Contact Us</Link></p>}
      </div>
    </section>}
  </>;
}
