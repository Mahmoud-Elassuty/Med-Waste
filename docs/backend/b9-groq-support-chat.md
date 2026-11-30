# B9 Groq customer-support chat

The public `ChatWidget` is mounted under the root authenticated router shell, so it is available on public pages and dashboards. It uses the existing `api()` client and therefore calls the client origin's `/api/chat` path; the client Vercel rewrite forwards it to the server project. Messages are kept only in `sessionStorage` for the current tab. The New Chat button clears them.

The server handles `POST /api/chat` and `GET /api/chat/status`. It validates message roles and lengths, keeps only the last ten messages for Groq, applies a 12 requests per 15 minutes IP limit, and never sends the API key to the browser. The editable knowledge and system instructions live in `server/src/data/medwasteKnowledge.ts`. Do not add unapproved prices, schedules, phone numbers, email addresses or regulatory claims to this module.

## Setup

1. Create a Groq API key in the Groq console. Put `GROQ_API_KEY=...` only in the ignored local `server/.env`; never use a `VITE_` variable or commit it. `GROQ_MODEL` defaults to `openai/gpt-oss-20b` and can be changed in the server environment.
2. Add the same `GROQ_API_KEY` as an encrypted environment variable on the **server** Vercel project, then redeploy that project. The client needs no Groq key.
3. Build and deploy the client so the root chat widget is available. Its `VITE_API_URL` may stay empty on Vercel so calls remain same-origin through the `/api/:path*` rewrite.
4. Keep server `CLIENT_ORIGIN=https://med-waste-client.vercel.app` for direct browser requests. The production widget uses the client origin's rewrite, so its requests are same-origin.
5. Check `GET /api/chat/status` through the client URL for `available: true`; then ask a knowledge-base question and an unknown price question. The second answer should direct the user to the live plan page or Contact Us, without inventing a price.

Groq's free plan has usage limits. The chat endpoint returns a concise retry message for rate limits and a support fallback for service errors. The existing optional guide/image assistant code remains separate and is not mounted alongside this support widget.
