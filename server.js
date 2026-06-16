require('dotenv').config();

const express = require('express');
// Lazy-load node-fetch so we can use it in CommonJS without ESM config
const fetch = (...args) =>
  import('node-fetch').then(({ default: fetchFn }) => fetchFn(...args));

let ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';
const CLAUDE_MODEL =
  process.env.CLAUDE_MODEL || 'claude-3-5-sonnet-latest';

let OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o';

if (!ANTHROPIC_API_KEY && !OPENAI_API_KEY) {
  // eslint-disable-next-line no-console
  console.warn(
    'No API key set. Add OPENAI_API_KEY or ANTHROPIC_API_KEY to your .env file.'
  );
}

const app = express();
app.use(express.json());
// Serve the existing frontend (index.html, CSS, JS) from this folder
app.use(express.static(__dirname));

// Determine active provider: OpenAI preferred when both are set
function activeProvider() {
  if (OPENAI_API_KEY) return 'openai';
  if (ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

app.get('/api/health', (req, res) => {
  const provider = activeProvider();
  res.json({
    ok: true,
    provider: provider,
    model: provider === 'openai' ? OPENAI_MODEL : CLAUDE_MODEL,
    hasToken: Boolean(provider),
  });
});

// Set Anthropic (Claude) key at runtime
app.post('/api/set-key', (req, res) => {
  const rawKey = (req.body && req.body.apiKey ? String(req.body.apiKey) : '').trim();
  if (!rawKey) {
    return res.status(400).json({ error: 'Missing apiKey' });
  }
  if (!rawKey.startsWith('sk-ant-')) {
    return res.status(400).json({ error: 'Invalid key format. Expected sk-ant-...' });
  }
  ANTHROPIC_API_KEY = rawKey;
  return res.json({ ok: true, provider: 'anthropic' });
});

// Set OpenAI key at runtime
app.post('/api/set-openai-key', (req, res) => {
  const rawKey = (req.body && req.body.apiKey ? String(req.body.apiKey) : '').trim();
  if (!rawKey) {
    return res.status(400).json({ error: 'Missing apiKey' });
  }
  if (!rawKey.startsWith('sk-')) {
    return res.status(400).json({ error: 'Invalid key format. Expected sk-...' });
  }
  OPENAI_API_KEY = rawKey;
  return res.json({ ok: true, provider: 'openai' });
});

app.post('/api/generate', async (req, res) => {
  const prompt = (req.body && req.body.prompt) || '';
  if (!prompt.trim()) {
    return res.status(400).json({ error: 'Missing prompt' });
  }

  const provider = activeProvider();
  if (!provider) {
    return res
      .status(500)
      .json({ error: 'No API key configured. Add OPENAI_API_KEY or ANTHROPIC_API_KEY to your .env file.' });
  }

  try {
    // ── OpenAI ──────────────────────────────────────────────────────────────
    if (provider === 'openai') {
      const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: OPENAI_MODEL,
          max_tokens: 4096,
          temperature: 0.9,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      const textBody = await openaiRes.text();

      if (!openaiRes.ok) {
        return res
          .status(openaiRes.status)
          .json({ error: 'OpenAI API error', details: textBody });
      }

      let parsed;
      try { parsed = JSON.parse(textBody); } catch (e) { parsed = null; }

      const outText =
        (parsed &&
          parsed.choices &&
          parsed.choices[0] &&
          parsed.choices[0].message &&
          parsed.choices[0].message.content) ||
        textBody;

      return res.json({ text: outText, provider: 'openai' });
    }

    // ── Anthropic / Claude ───────────────────────────────────────────────────
    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: 4096,
        temperature: 0.9,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    const textBody = await claudeRes.text();

    if (!claudeRes.ok) {
      return res
        .status(claudeRes.status)
        .json({ error: 'Claude API error', details: textBody });
    }

    let parsed;
    try {
      parsed = JSON.parse(textBody);
    } catch (e) {
      parsed = null;
    }

    let outText = '';
    if (parsed && Array.isArray(parsed.content)) {
      outText = parsed.content
        .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('\n');
    }
    if (!outText) outText = textBody;

    return res.json({ text: outText, provider: 'anthropic' });
  } catch (err) {
    return res
      .status(500)
      .json({ error: 'Server error', details: String(err.message || err) });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Server running on http://localhost:${PORT}`);
});

