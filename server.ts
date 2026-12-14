import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import path from 'path';

dotenv.config();

/**
 * Slim API server.
 *
 * All accounts, profiles, projects and member approvals now live in Firebase
 * (Authentication + Firestore, see firestore.rules). The only thing this server
 * still does is what the browser cannot: keep GEMINI_API_KEY secret for the
 * guided-tour voice-over (/api/tts) and report health.
 */

const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const ttsAi =
  geminiApiKey && geminiApiKey !== 'MY_GEMINI_API_KEY'
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;
const ttsCache = new Map<string, string>();

const PORT = 3000;
const ROOT_DIR = process.cwd();

export function createApiApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ttsConfigured: Boolean(ttsAi) });
  });

  // --- Natural Male Voiceover TTS Route for Guided Office Tour ---
  app.post('/api/tts', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (text.length < 2 || text.length > 650) {
      res.status(400).json({ error: 'Narration text must be 2-650 characters.' });
      return;
    }
    if (!ttsAi) {
      res.status(503).json({ error: 'Server voice synthesis key unavailable.' });
      return;
    }

    const cached = ttsCache.get(text);
    if (cached) {
      res.json({ audioBase64: cached, mimeType: 'audio/wav' });
      return;
    }

    try {
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: 'Natural, warm, calm, articulate adult male architectural guide',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Charon' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        res.status(502).json({ error: 'No audio returned from voice synthesis model.' });
        return;
      }

      if (ttsCache.size >= 40) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(text, base64Audio);

      res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch {
      res.status(503).json({ error: 'Unable to synthesize guide narration audio.' });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

  if (process.env.NODE_ENV !== 'production') {
    // Dynamic import keeps Vite (native bindings) out of the serverless bundle.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Team Terminator server listening on http://0.0.0.0:${PORT}`);
  });
}

// On Vercel the API is served by api/index.ts; only self-host when run directly.
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
