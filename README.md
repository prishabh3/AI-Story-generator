# Hindi Cartoon Script Generator

A browser-based tool that generates full Hindi animated cartoon scripts. You pick a story category (e.g. "सास-बहू की कहानी"), the app calls an AI model to produce 100 story ideas for that category, you click one to refine it into a unique premise, then pick a video duration and the AI writes a complete multi-scene script with character dialogue, stage directions, and a narrator's moral. The whole flow runs in three steps from category → idea → script. Built specifically for Niraj's Hindi cartoon YouTube channel.

---

## Tech Stack

| Layer | Technology | Version | What it does |
|---|---|---|---|
| Frontend | HTML / CSS / JavaScript | Vanilla (no framework) | All UI, user flow, and API calls live in one `index.html` file |
| Backend | Node.js + Express | Express 4.19 | Serves static files and proxies requests to the AI provider |
| AI — primary | Anthropic Claude API | `claude-3-5-sonnet-latest` | Generates story ideas, fresh premises, and full scripts |
| AI — secondary | OpenAI ChatCompletions API | `gpt-4o` | Drop-in alternative; takes priority over Claude when both keys are set |
| HTTP client | node-fetch | v3.3 (ESM) | Used inside the backend to call external AI APIs |
| Config | dotenv | 16.4 | Loads `.env` into `process.env` at startup |
| Deployment | Vercel | v2 config | Routes `/api/*` to the Express serverless function; everything else serves `index.html` |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                     Browser                         │
│                                                     │
│  index.html (HTML + CSS + vanilla JS)               │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────┐  │
│  │  Category    │→ │  Idea picker │→ │  Script   │  │
│  │  screen      │  │  screen      │  │  screen   │  │
│  └──────┬───────┘  └──────┬───────┘  └─────┬─────┘  │
│         │  fetch()        │ fetch()         │ fetch() │
└─────────┼─────────────────┼─────────────────┼────────┘
          │                 │                 │
          ▼                 ▼                 ▼
┌─────────────────────────────────────────────────────┐
│              Express server  (server.js)            │
│                                                     │
│  GET  /api/health          POST /api/set-key        │
│  POST /api/set-openai-key  POST /api/generate       │
│                                                     │
│  activeProvider()  →  'openai' | 'anthropic' | null │
└────────────────────────┬────────────────────────────┘
                         │
            ┌────────────┴────────────┐
            ▼                         ▼
┌──────────────────────┐  ┌───────────────────────────┐
│  Anthropic Claude    │  │  OpenAI ChatCompletions   │
│  api.anthropic.com   │  │  api.openai.com           │
│  /v1/messages        │  │  /v1/chat/completions     │
└──────────────────────┘  └───────────────────────────┘
```

The Express server does two things: it serves `index.html` (and any assets) as static files via `express.static`, and it exposes four API routes that the frontend calls with `fetch()`. There is no database. State that needs to survive the browser session (the API keys) lives in module-level `let` variables on the server. State that only matters for the current user session (selected category, idea, generated script signatures) lives in the browser's JavaScript memory.

---

## How the Pieces Fit Together

When you open the app, the browser loads `index.html` from Express. The page JavaScript immediately calls `GET /api/health` to find out if the backend has an AI key configured. If it does, the green status dot appears and you can start generating. If not, a red dot and an overlay prompt you to paste a key.

Generating content happens in three sequential AI calls, each triggered by a user action:

**Call 1 — Ideas.** When you click a category card, the browser sends a prompt to `POST /api/generate` asking for exactly 100 story ideas as a JSON array. The backend forwards this to whichever AI provider is active (OpenAI if its key is set, otherwise Claude), gets a text response, and returns `{ text, provider }`. The frontend strips markdown fences, JSON-parses the text, and renders each idea as a clickable chip.

**Call 2 — Fresh premise.** Clicking an idea chip triggers a second `POST /api/generate` with a prompt that says: take this base idea, write one fresh 20–35 word variant in simple Hindi, no repetition of the original wording. The response becomes the actual premise used for the script. This step ensures every script starts from a slightly unique angle even when two users pick the same base idea.

**Call 3 — Script.** Clicking "Script बनाओ" opens a duration modal. Picking a duration (15–20 min / 20–25 min / 25–30 min) triggers the third call. The prompt instructs the AI to write a full episode: pick a title, invent 4–6 village characters, divide the story into 18–35 scenes (the count depends on duration), include at least one emotional scene, end with justice or truth winning, and voice a moral through the NARRATOR. A `UNIQ-` token with the current timestamp and a random number is appended to every prompt to reduce output similarity across runs. If the returned script matches one already generated in this session (checked by normalised text hash in `generatedScriptSignatures`), the request retries up to twice with an added instruction to write something completely different.

---

## Quick Start

### Prerequisites

- Node.js 18 or later
- An API key from [Anthropic](https://console.anthropic.com/settings/keys) **or** [OpenAI](https://platform.openai.com/api-keys)

### Steps

```bash
# 1. Clone and enter the project
git clone https://github.com/prishabh3/AI-Story-generator.git
cd "AI Story generatyor"

# 2. Install dependencies
npm install

# 3. Create your environment file
cp .env.example .env
```

Open `.env` and fill in at least one key:

```env
# Required: at least one of these two
ANTHROPIC_API_KEY=sk-ant-api03-...
OPENAI_API_KEY=sk-...

# Optional overrides (defaults shown)
CLAUDE_MODEL=claude-3-5-sonnet-latest
OPENAI_MODEL=gpt-4o
PORT=3000
```

> **Which provider gets used?** If both keys are set, OpenAI takes priority. This is hardcoded in `activeProvider()` in `server.js`. Change the function if you want Claude preferred.

```bash
# 4. Start the server
npm start

# 5. Open in browser
open http://localhost:3000
```

The page will show a green status dot if the backend found a key. If it shows red, click the dot to open the key entry overlay and paste a key — it posts to `/api/set-key` and sets it in memory until the server restarts.

### Running on a Different Port

```bash
PORT=8080 npm start
```

---

## Feature Walkthrough

### Step 1 — Pick a Category

The home screen shows eight category cards. Each card is a story genre:

| Card | Genre |
|---|---|
| 👩‍👧 | सास-बहू की कहानी (mother-in-law / daughter-in-law) |
| 👫 | भाई-बहन की कहानी (siblings) |
| 💰 | लालच और सजा (greed and punishment) |
| 🙏 | भगवान का चमत्कार (divine miracle) |
| 👧 | बेटी की कहानी (daughter's story) |
| 🌾 | गरीब की जीत (the poor person wins) |
| 🏠 | पारिवारिक नाटक (family drama) |
| ❤️ | प्रेम और त्याग (love and sacrifice) |

Click any card. The app moves to Screen 2 and immediately begins loading 100 ideas.

### Step 2 — Pick an Idea

While ideas load, a spinner is shown. Once the AI responds, 100 idea chips appear. Each chip is a 1–2 sentence story premise. Click one:

- The chip highlights in green.
- A "Generating fresh idea…" indicator appears below.
- The backend runs a second AI call to produce a variant of your chosen premise.
- Once done, the refined premise appears and the "Script बनाओ" button enables.

The refine step typically takes 3–8 seconds.

### Step 3 — Choose Duration and Generate

Click "🎬 इस Idea से Script बनाओ". A modal appears with three options:

| Option | Scene count | Use case |
|---|---|---|
| 15–20 मिनट | 18–22 scenes | Shorter, faster stories |
| 20–25 मिनट | 22–28 scenes | Standard episode length |
| 25–30 मिनट | 28–35 scenes | Long-form, detailed narrative |

Pick one. The app moves to Screen 3 and shows a spinner while the script generates. This call typically takes 20–60 seconds because the output is long.

The finished script is displayed with colour-coded formatting:
- **Yellow** — `EPISODE TITLE:` and `SCENE N –` headings
- **Green italic** — stage directions in parentheses `(रोते हुए)`
- **Purple** — `NARRATOR:` lines

The "📋 Copy करो" button copies the plain text to clipboard. The "🔄 नई Category" button resets to Screen 1.

---

## API Reference

All routes are on the same Express server that serves the frontend. There is no authentication — the server relies on being run locally or behind Vercel's project isolation.

### `GET /api/health`

Returns the server's current state. The frontend calls this on load and after setting a key.

**Response**

```json
{
  "ok": true,
  "provider": "anthropic",
  "model": "claude-3-5-sonnet-latest",
  "hasToken": true
}
```

`provider` is `"openai"`, `"anthropic"`, or `null`. `hasToken` is `false` when no key is set.

---

### `POST /api/set-key`

Sets the Anthropic key in the server's memory for the current process lifetime. Does not write to `.env`.

**Request body**

```json
{ "apiKey": "sk-ant-api03-..." }
```

**Validation** — key must start with `sk-ant-`. Returns `400` if missing or wrong format.

**Response**

```json
{ "ok": true, "provider": "anthropic" }
```

---

### `POST /api/set-openai-key`

Sets the OpenAI key in memory. Once set, OpenAI takes priority over Anthropic for all subsequent `/api/generate` calls.

**Request body**

```json
{ "apiKey": "sk-proj-..." }
```

**Validation** — key must start with `sk-`. Returns `400` if missing or wrong format.

**Response**

```json
{ "ok": true, "provider": "openai" }
```

---

### `POST /api/generate`

The single generation endpoint. Forwards the prompt to whichever provider is active and returns the text response.

**Request body**

```json
{ "prompt": "तुम एक Hindi animated cartoon story idea generator हो..." }
```

**Response**

```json
{
  "text": "EPISODE TITLE: ...\n\nSCENE 1 – ...",
  "provider": "anthropic"
}
```

**Error cases**

| HTTP status | When |
|---|---|
| `400` | `prompt` is empty or missing |
| `500` | No API key is configured on the server |
| `4xx` / `5xx` (proxied) | The upstream AI API returned an error; `details` field contains the raw response body |

---

## Database Layout

There is no database. This application is entirely stateless:

| What | Where it lives | Lifetime |
|---|---|---|
| Anthropic API key | `let ANTHROPIC_API_KEY` in `server.js` module scope | Until server process restarts |
| OpenAI API key | `let OPENAI_API_KEY` in `server.js` module scope | Until server process restarts |
| Selected category | `var selCat` in the browser's IIFE | Current page load |
| Selected idea | `var selIdea` in the browser's IIFE | Current page load |
| Selected duration | `var selDuration` in the browser's IIFE | Current page load |
| Script deduplication set | `var generatedScriptSignatures` (a `Set`) in the browser's IIFE | Current page load |

For persistent key storage, put the keys in `.env`. For production deployments on Vercel, add them as Environment Variables in the Vercel project settings — serverless functions are stateless and the in-memory approach does not survive across requests there.

---

## Key Design Decisions

### 1. node-fetch v3 loaded with dynamic `import()`

node-fetch v3 is published as an ES module only. The project uses CommonJS (`require`). Doing `const fetch = require('node-fetch')` fails at startup. The workaround used is lazy-loading:

```js
const fetch = (...args) =>
  import('node-fetch').then(({ default: fetchFn }) => fetchFn(...args));
```

This defers the ESM import to the first time `fetch` is called, which works in Node.js 18+ without any ESM config changes.

### 2. OpenAI takes priority when both keys are present

`activeProvider()` checks OpenAI first. The original app was Claude-only; OpenAI was added as an alternative. The decision to prefer OpenAI when both are set means you can test with OpenAI without deleting your Anthropic key. If you want the opposite behaviour, swap the two `if` checks in `activeProvider()`.

### 3. Script uniqueness by content signature, not by prompt alone

Because the AI sometimes produces similar output for the same category/idea combination, the frontend tracks every script it has generated in the current session using a normalised text hash (lowercased, whitespace-collapsed). Before returning a script, `requestUniqueScript()` checks the hash against `generatedScriptSignatures`. On collision it retries the call with an additional instruction appended to the prompt. It gives up after two retries and returns whatever it got. This is browser-side only — clearing the page resets the set.

### 4. Two-argument `.then()` for separating JSON parse errors from intentional throws

In the `askClaude` function, an unsuccessful HTTP response needs to (a) try to parse the error body as JSON for a clean message, and (b) fall back to a generic message if the body is not JSON. Using `.then(onFulfilled).catch(handler)` is wrong because `catch` would also fire when `onFulfilled` throws intentionally. The correct pattern is `.then(onFulfilled, onRejected)` — the second argument only fires when the promise itself rejects (i.e. JSON.parse failed), not when `onFulfilled` throws.

### 5. Demo mode as a silent fallback

If the entire `fetch` to the backend fails (network down, no server running), `askClaude` catches the error and switches to demo mode, returning hardcoded Hindi content. This is intentional for offline/no-key development so the UI flow can be tested without any API access. Demo mode is indicated by the status bar text changing to "Demo mode active ✓ (without API)".

### 6. Prompt includes a uniqueness seed token

Every script generation prompt appends `Variation seed: UNIQ-<timestamp>-<random>`. This string has no semantic meaning to the model but it shifts the output enough that the AI is less likely to produce verbatim-repeated output for the same category and idea combination across multiple runs.

---

## Testing

There is no automated test suite in this project. All verification is manual.

**To test the backend routes manually:**

```bash
# Check health
curl http://localhost:3000/api/health

# Set an Anthropic key
curl -X POST http://localhost:3000/api/set-key \
  -H "Content-Type: application/json" \
  -d '{"apiKey":"sk-ant-..."}'

# Generate a simple response
curl -X POST http://localhost:3000/api/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Say hello in Hindi in one sentence."}'
```

**To test the frontend manually:**

1. Start the server without any keys set in `.env` — verify the status bar shows red and demo mode activates when you try to generate ideas.
2. Start the server with a valid key — verify the full flow works: category → 100 ideas → fresh premise → script.
3. Click the same idea twice — verify the second script differs from the first (uniqueness retry logic).
4. Test the copy button in a browser that blocks clipboard access — verify the `execCommand('copy')` fallback runs without an error.

---

## Project Structure

```
AI Story generatyor/
│
├── index.html          # The entire frontend. Contains HTML, all CSS in a <style>
│                       # block, and all JS in a single IIFE at the bottom.
│                       # No build step, no bundler, no framework.
│
├── server.js           # Express backend. Serves static files, validates API keys,
│                       # and proxies /api/generate to Anthropic or OpenAI.
│
├── package.json        # Three runtime dependencies: express, dotenv, node-fetch.
│                       # No dev dependencies. One script: "start" → node server.js
│
├── package-lock.json   # Locked dependency tree for reproducible installs.
│
├── vercel.json         # Deployment config for Vercel. Routes /api/* to server.js
│                       # as a serverless function; all other paths serve index.html.
│
├── .env                # Local secrets. Never committed. Contains API keys.
│
├── .env.example        # Committed template showing which variables are needed.
│
└── .gitignore          # Excludes node_modules/, .env, .DS_Store
```

---

## Common Issues

### Server starts but page shows red dot and demo mode activates

The backend is running but has no API key. Either:
- You did not create a `.env` file — copy `.env.example` to `.env` and add your key.
- The `.env` file exists but the key variable name is wrong — it must be exactly `ANTHROPIC_API_KEY` or `OPENAI_API_KEY`.
- You are on Vercel and set the key via the UI overlay — that posts to `/api/set-key` which stores the key in memory, but the next serverless function invocation is a fresh process with no key. Set the key in Vercel → Project → Settings → Environment Variables instead.

### `Error [ERR_REQUIRE_ESM]` on startup

You are running an older version of the code that tried to `require('node-fetch')` directly. The current code uses a dynamic `import()` wrapper and should not hit this. If you see it, make sure you pulled the latest `server.js`.

### Port 3000 is already in use

```bash
PORT=3001 npm start
```

### Ideas load but script generation hangs or times out

The script prompt requests a very long output (28–35 scenes). Some API tiers have per-request timeout limits. On Vercel the default serverless function timeout is 10 seconds on the Hobby plan — long script generation will fail. Upgrade to Pro (60 s timeout) or run locally.

### OpenAI key is set but Claude is being called instead

`activeProvider()` returns `'openai'` only if `OPENAI_API_KEY` is a non-empty string. Check that the variable name in `.env` is exactly `OPENAI_API_KEY` (no spaces, correct case) and that you restarted the server after editing `.env`.

### Script output looks unstyled (plain text, no colour)

`formatScript()` applies colour by wrapping matched patterns in `<span>` tags and setting `innerHTML` on the output div. If the AI response does not follow the `SCENE N –` / `NARRATOR:` format the styles will not apply, but the text will still be readable. This is an AI output variance issue, not a code bug.

---

Made with love by Rishabh for Niraj.
