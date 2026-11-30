import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { medwasteSystemPrompt } from '../data/medwasteKnowledge.js';

const messageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(1000),
}).strict();
const requestSchema = z.object({ messages: z.array(messageSchema).min(1).max(30) }).strict();
const completionSchema = z.object({
  choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
});

export function createChatRouter() {
  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 12,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { code: 'RATE_LIMITED', message: 'Too many chat requests. Please try again later.' },
  });

  router.get('/chat/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ data: { available: Boolean(env.GROQ_API_KEY) } });
  });

  router.post('/chat', limiter, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const parsed = requestSchema.safeParse(req.body);
    if (!parsed.success || parsed.data.messages.at(-1)?.role !== 'user') {
      res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Send a conversation ending with a user message, up to 1000 characters per message.' });
      return;
    }
    if (!env.GROQ_API_KEY) {
      res.status(503).json({ code: 'SERVICE_UNAVAILABLE', message: 'Chat is not configured yet. Please use Contact Us.' });
      return;
    }

    try {
      const latestQuestion = parsed.data.messages.at(-1)?.content ?? '';
      const replyLanguage = /[\u0600-\u06FF]/u.test(latestQuestion) ? 'Arabic' : 'English';
      const languageRule = replyLanguage === 'Arabic'
        ? 'For this turn, answer entirely in Arabic. Do not use an English sentence unless it is a proper name or a website path.'
        : 'For this turn, answer entirely in English. Do not use Arabic script, even if earlier messages or the knowledge base mention Arabic.';
      const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: env.GROQ_MODEL,
          messages: [{ role: 'system', content: `${medwasteSystemPrompt}\n\n${languageRule}` }, ...parsed.data.messages.slice(-10)],
          temperature: 0,
          max_completion_tokens: 240,
          stream: false,
        }),
        signal: AbortSignal.timeout(25_000),
      });
      if (upstream.status === 429) {
        res.status(429).json({ code: 'RATE_LIMITED', message: 'The assistant is busy. Please try again shortly.' });
        return;
      }
      if (!upstream.ok) {
        res.status(503).json({ code: 'SERVICE_UNAVAILABLE', message: 'The assistant is unavailable. Please use Contact Us.' });
        return;
      }
      const completion = completionSchema.safeParse(await upstream.json());
      const answer = completion.success ? completion.data.choices[0]?.message.content?.trim() : '';
      if (!answer) throw new Error('Empty chat completion');
      res.json({ data: { answer: answer.slice(0, 1800) } });
    } catch {
      res.status(503).json({ code: 'SERVICE_UNAVAILABLE', message: 'The assistant is unavailable. Please use Contact Us.' });
    }
  });

  return router;
}
