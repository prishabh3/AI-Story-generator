require('dotenv').config();

const express = require('express');
// Lazy-load node-fetch so we can use it in CommonJS without ESM config
const fetch = (...args) =>
  import('node-fetch').then(({ default: fetchFn }) => fetchFn(...args));

let ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY || '';
const CLAUDE_MODEL =
  process.env.CLAUDE_MODEL || 'claude-3-5-sonnet-latest';

if (!ANTHROPIC_API_KEY) {
  // eslint-disable-next-line no-console
  console.warn(
    'ANTHROPIC_API_KEY is not set. Create a .env file with ANTHROPIC_API_KEY=your_claude_key'
  );
}

const app = express();
app.use(express.json());
// Serve the existing frontend (index.html, CSS, JS) from this folder
app.use(express.static(__dirname));

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    model: CLAUDE_MODEL,
    hasToken: Boolean(ANTHROPIC_API_KEY),
  });
});

app.post('/api/set-key', (req, res) => {
  const rawKey = (req.body && req.body.apiKey ? String(req.body.apiKey) : '').trim();
  if (!rawKey) {
    return res.status(400).json({ error: 'Missing apiKey' });
  }
  if (!rawKey.startsWith('sk-ant-')) {
    return res.status(400).json({ error: 'Invalid key format. Expected sk-ant-...' });
  }
  ANTHROPIC_API_KEY = rawKey;
  return res.json({ ok: true });
});

app.post('/api/generate', async (req, res) => {
  const prompt = (req.body && req.body.prompt) || '';
  if (!prompt.trim()) {
    return res.status(400).json({ error: 'Missing prompt' });
  }
  if (!ANTHROPIC_API_KEY) {
    return res
      .status(500)
      .json({ error: 'ANTHROPIC_API_KEY not configured on server' });
  }

  try {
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

    return res.json({ text: outText });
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

