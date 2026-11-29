import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../config/env.js', () => ({ env: {
  XAI_API_KEY: 'test-only-key', XAI_CHAT_MODEL: 'grok-4.7', XAI_IMAGE_MODEL: 'grok-imagine-image-2.0',
  HF_TOKEN: '', HF_MODEL: '', HF_VISION_MODEL: '', HF_IMAGE_MODEL: '',
} }));

import { createAssistantRouter } from '../routes/assistant.js';

const app = express();
app.use(express.json({ limit: '3mb' }));
app.use('/api', createAssistantRouter());

afterEach(() => vi.unstubAllGlobals());

describe('B9 xAI assistant', () => {
  it('answers a text question with bounded, non-stored xAI Responses input', async () => {
    const call = vi.fn().mockResolvedValue(new Response(JSON.stringify({ output: [
      { type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: 'Use a rigid sharps container.' }] },
    ] }), { status: 200 }));
    vi.stubGlobal('fetch', call);
    const response = await request(app).post('/api/assistant').send({ messages: [{ role: 'user', content: 'Where do needles go?' }] }).expect(200);
    expect(response.body.data.answer).toBe('Use a rigid sharps container.');
    const [url, options] = call.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.x.ai/v1/responses');
    const body = JSON.parse(options.body as string);
    expect(body.model).toBe('grok-4.7');
    expect(body.store).toBe(false);
    expect(body.input.at(-1)).toEqual({ role: 'user', content: 'Where do needles go?' });
  });

  it('sends the latest photo as an image input', async () => {
    const call = vi.fn().mockResolvedValue(new Response(JSON.stringify({ output: [
      { type: 'message', content: [{ type: 'output_text', text: 'Ask the infection-control officer.' }] },
    ] }), { status: 200 }));
    vi.stubGlobal('fetch', call);
    const imageDataUrl = `data:image/png;base64,${Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString('base64')}`;
    await request(app).post('/api/assistant').send({ messages: [{ role: 'user', content: 'What is this?' }], imageDataUrl }).expect(200);
    const body = JSON.parse((call.mock.calls[0] as [string, RequestInit])[1].body as string);
    expect(body.input.at(-1).content).toEqual([
      { type: 'input_text', text: 'What is this?' }, { type: 'input_image', image_url: imageDataUrl },
    ]);
  });

  it('returns a generated image with the detected MIME type', async () => {
    const jpeg = Buffer.from([255, 216, 255, 224, 0, 16]);
    const call = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: jpeg.toString('base64') }] }), { status: 200 }));
    vi.stubGlobal('fetch', call);
    const response = await request(app).post('/api/assistant/image').send({ prompt: 'A safe sharps box' }).expect(200);
    expect(response.body.data.imageDataUrl).toBe(`data:image/jpeg;base64,${jpeg.toString('base64')}`);
    const [url, options] = call.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.x.ai/v1/images/generations');
    expect(JSON.parse(options.body as string)).toMatchObject({ model: 'grok-imagine-image-2.0', response_format: 'b64_json', quality: 'low' });
  });

  it('keeps provider errors private and rejects invalid input', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('private provider message', { status: 402 })));
    const unavailable = await request(app).post('/api/assistant').send({ messages: [{ role: 'user', content: 'Hello' }] }).expect(503);
    expect(unavailable.text).not.toContain('private provider message');
    await request(app).post('/api/assistant').send({ messages: [{ role: 'assistant', content: 'Hello' }] }).expect(400);
  });
});
