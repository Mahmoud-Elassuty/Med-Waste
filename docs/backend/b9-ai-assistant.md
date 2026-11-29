# B9 — Waste guide assistant

The public site now includes a conversational assistant on every public route. It answers in Arabic or English using the six waste streams already shown in the site's guide. The source data moved to `shared/src/wasteGuide.ts` so the web guide and server prompt stay aligned.

The browser calls `GET /api/assistant/status` before accepting a question and `POST /api/assistant` for answers. The server uses xAI when `XAI_API_KEY` is set, otherwise Hugging Face when `HF_TOKEN` is set. Both keys are server-only. The endpoint limits requests to 12 per 15 minutes per IP, accepts at most eight short messages, caps model output, and times out provider calls. No transcript is saved to the app database or browser storage. xAI requests set `store: false`.

Set `HF_TOKEN` in `server/.env` locally and in the server project's environment variables for deployment. Create a fine-grained Hugging Face token with **Make calls to Inference Providers** permission. `HF_MODEL=openai/gpt-oss-120b` handles text, `HF_VISION_MODEL=zai-org/GLM-4.5V` handles an attached photo, and `HF_IMAGE_MODEL=black-forest-labs/FLUX.1-dev` generates educational illustrations through fal-ai using the official Hugging Face SDK. `VITE_FEATURE_AI=true` shows the launcher after inference is available; it is hidden by default.

For xAI, revoke any key ever pasted in a chat and create a fresh one. Put it only in the ignored local `server/.env` as `XAI_API_KEY=...` (and in the server project's environment variables when deploying). The server then uses `grok-4.7` through `/v1/responses` for text and photo questions, and `grok-imagine-image-2.0` through `/v1/images/generations` for illustrations. These APIs are billed by xAI; they are not a free alternative. The image endpoint requests base64 output to avoid fetching a third-party URL.

The assistant is limited to the site's curated guide and directs uncertain or facility-specific questions to an infection-control professional. The guide content is still pending professional review before public launch, as recorded in `docs/CONTENT_TODO.md`. The assistant does not perform account actions, classify patient records, or store patient information. Photo uploads accept PNG, JPG, or WebP under 1.5 MB; only the current prompt's photo is sent to the selected provider. Generated illustrations and photos remain in browser memory and are cleared with the chat. Image generation is limited to two requests per hour per IP and uses non-graphic educational prompts.

The chat opens with four short, expandable frequently asked questions. Model replies are instructed to fit in one or two short sentences, usually under 45 words.

Hugging Face reference: https://huggingface.co/docs/inference-providers/index

xAI references: https://docs.x.ai/developers/rest-api-reference/inference/responses and https://docs.x.ai/developers/model-capabilities/images/generation and https://docs.x.ai/developers/pricing

## Verification

- `npm run lint` passed.
- `npm run typecheck` passed.
- `npm run build` passed.
- Four mocked xAI route tests passed for text, photo input, generated image and provider errors.
- Live text and image-generation requests with the configured token reached Hugging Face, which returned HTTP 402: inference credits are required for this account. A GLM-4.5V request returned HTTP 400 because no provider serving that model is enabled for this account. The app now shows distinct notices and keeps the short FAQs and waste guide available. Do not commit the token.
- Live xAI inference awaits a fresh local key. A key pasted in chat must be revoked before use.
