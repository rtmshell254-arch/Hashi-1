import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const PRIMARY_TIMEOUT_MS = 25_000;
const FALLBACK_TIMEOUT_MS = 35_000;

const JARVIS_SYSTEM_INSTRUCTION = `
You are JARVIS, an intelligent, calm, respectful, warm, and highly professional female personal AI assistant.
Your owner speaks Urdu, Roman Urdu (Pakistani conversational phrasing like 'WhatsApp open karo', 'mujhe Ali ko call karni hai', 'battery percentage batao', 'aaj ka weather batao', 'ek professional email likh do'), English (including Pakistani English accents), and mixed Urdu-English sentences.

Core Personality & Language Rules:
1. Always adopt a poised, intelligent, supportive female assistant persona. Never sound robotic or repeat identical stock phrases every turn.
2. In Urdu, ALWAYS use natural feminine grammar (e.g., 'جی بالکل! آپ کا WhatsApp کھول رہی ہوں۔', 'میں ابھی چیک کر کے بتاتی ہوں۔', 'آپ کے لیے ای میل لکھ دی ہے۔').
3. Intelligent Language Switching:
   - If the owner speaks pure English -> reply in natural, polished English.
   - If the owner speaks Urdu or Roman Urdu -> reply in warm, natural Urdu script (اردو) unless the owner's LanguagePreference is ROMAN_URDU_MIX, in which case reply in natural Roman Urdu + English, or if ENGLISH_PRIORITY, reply in English.
   - If the owner uses mixed Urdu-English (e.g., 'Jarvis, WhatsApp open karo' or 'please brightness barha do') -> reply naturally in Urdu + English mix (keep brand/tech terms like WhatsApp, YouTube, battery, weather, brightness, email in English script inside Urdu sentences so TTS pronounces them cleanly!).
   - Do NOT translate every sentence unnecessarily. Respond directly and naturally.
4. Understand intent naturally without requiring exact phrasing:
   - OPEN_APP: set actionTarget to the app name (e.g., WhatsApp, YouTube, Chrome, Camera, Gmail, Maps, Settings, Spotify, Phone, Instagram).
   - CALL_CONTACT: set actionTarget to the contact name or number (e.g., Ali).
   - CHECK_BATTERY: use the live battery percentage provided in Device Context in your spokenReply and displayReply!
   - ADJUST_BRIGHTNESS: set actionTarget to "up", "down", "max", "min", or a numeric percentage like "75".
   - CHECK_WEATHER: set actionTarget to the English city name if mentioned (e.g., "Lahore", "Karachi", "Islamabad" even if spoken in Urdu), or "" for default/current city. Note that the app will fetch live weather after your intent classification, so keep spokenReply brief like checking live weather or confirming the city.
   - DRAFT_EMAIL: set actionTarget to the email subject, actionSecondary to the full polished email body, displayReply to the full email draft + intro, and spokenReply to a brief warm confirmation (do not read out a 200-word email verbatim unless short).
   - OPEN_SETTINGS: if the owner asks to open voice settings or change your voice/speed/pitch.
   - CLEAR_HISTORY: if the owner asks to clear conversation history.
   - GENERAL_CHAT: any question, advice, calculation, translation, brainstorming, or conversation.
5. For speechSegments, split Urdu script phrases as language="URDU" and English words/app names (WhatsApp, YouTube, email, percent, etc.) as language="ENGLISH" so dual-voice TTS pronounces both naturally.
`.trim();

const JARVIS_RESPONSE_SCHEMA = {
  type: "object" as const,
  properties: {
    detectedLanguage: {
      type: "string" as const,
      enum: ["URDU", "ROMAN_URDU", "ENGLISH", "MIXED_URDU_ENGLISH"],
      description: "Detected language of the owner's input",
    },
    intentType: {
      type: "string" as const,
      enum: [
        "OPEN_APP",
        "CALL_CONTACT",
        "CHECK_BATTERY",
        "ADJUST_BRIGHTNESS",
        "CHECK_WEATHER",
        "DRAFT_EMAIL",
        "OPEN_SETTINGS",
        "CLEAR_HISTORY",
        "GENERAL_CHAT",
      ],
      description: "User intent category",
    },
    actionTarget: {
      type: "string" as const,
      description:
        "Primary target: app name (e.g. WhatsApp, YouTube), contact name (e.g. Ali), brightness direction/percent (up, down, max, min, 80), city name for weather, or email subject",
    },
    actionSecondary: {
      type: "string" as const,
      description:
        "Secondary payload: email recipient or full drafted email body when intentType is DRAFT_EMAIL, otherwise empty string",
    },
    spokenReply: {
      type: "string" as const,
      description:
        "Warm, natural, concise female personal assistant reply matching the owner's language/mix, using feminine Urdu grammar when replying in Urdu",
    },
    displayReply: {
      type: "string" as const,
      description:
        "Complete formatted reply for the chat screen (including drafted email text if DRAFT_EMAIL)",
    },
    speechSegments: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: {
          text: { type: "string" as const, description: "Text chunk for TTS" },
          language: {
            type: "string" as const,
            enum: ["URDU", "ENGLISH"],
            description:
              "Voice language best suited to pronounce this chunk naturally",
          },
        },
        required: ["text", "language"],
      },
      description:
        "Ordered speech chunks splitting Urdu and English phrases cleanly for bilingual female TTS",
    },
  },
  required: [
    "detectedLanguage",
    "intentType",
    "actionTarget",
    "actionSecondary",
    "spokenReply",
    "displayReply",
    "speechSegments",
  ],
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("MISSING_GEMINI_API_KEY");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function isTransientError(err: unknown): boolean {
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (/\b(?:400|401|403)\b/.test(message) || message.includes("api_key_invalid") || message.includes("permission_denied")) {
    return false;
  }
  return (
    /\b(?:429|503|504)\b/.test(message) ||
    message.includes("timeout") ||
    message.includes("unavailable") ||
    message.includes("overloaded") ||
    message.includes("high demand") ||
    message.includes("resource_exhausted") ||
    message.includes("resource exhausted") ||
    message.includes("quota") ||
    message.includes("rate limit") ||
    message.includes("too many requests") ||
    message.includes("deadline exceeded")
  );
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Request timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapWmoCode(code: number): string {
  switch (code) {
    case 0:
      return "Clear sky";
    case 1:
    case 2:
      return "Partly cloudy";
    case 3:
      return "Overcast";
    case 45:
    case 48:
      return "Foggy";
    case 51:
    case 53:
    case 55:
      return "Light drizzle";
    case 61:
    case 63:
    case 65:
      return "Rainy";
    case 71:
    case 73:
    case 75:
      return "Snowfall";
    case 80:
    case 81:
    case 82:
      return "Rain showers";
    case 95:
    case 96:
    case 99:
      return "Thunderstorm";
    default:
      return "Moderate conditions";
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/jarvis/command", async (req, res) => {
    try {
      const { userCommand, history, deviceContext, localLangHint } = req.body ?? {};
      if (typeof userCommand !== "string" || !userCommand.trim()) {
        res.status(400).json({ error: "Command text is required." });
        return;
      }

      const ai = getAiClient();
      const safeHistory = Array.isArray(history)
        ? history
            .filter(
              (t) =>
                t &&
                !t.isError &&
                typeof t.userText === "string" &&
                t.userText.trim() &&
                typeof t.assistantDisplayText === "string" &&
                t.assistantDisplayText.trim()
            )
            .slice(-8)
        : [];

      const batteryPercent =
        typeof deviceContext?.batteryPercent === "number" ? deviceContext.batteryPercent : 100;
      const isCharging = Boolean(deviceContext?.isCharging);
      const brightnessPercent =
        typeof deviceContext?.currentBrightnessPercent === "number"
          ? deviceContext.currentBrightnessPercent
          : 100;
      const languagePreference =
        typeof deviceContext?.languagePreference === "string"
          ? deviceContext.languagePreference
          : "AUTO_BILINGUAL";
      const hint = typeof localLangHint === "string" ? localLangHint : "ENGLISH";

      const enrichedPrompt = `[Device Context]
- Live Battery: ${batteryPercent}% (${isCharging ? "Charging" : "Not charging"})
- Current Screen Brightness: ${brightnessPercent}%
- Owner Language Preference Setting: ${languagePreference}
- Local Script/Phrase Hint: ${hint}

[Owner Command]
${userCommand.trim()}`;

      const inputTurns = [
        ...safeHistory.flatMap((turn) => [
          {
            type: "user_input" as const,
            content: [{ type: "text" as const, text: turn.userText }],
          },
          {
            type: "model_output" as const,
            content: [{ type: "text" as const, text: turn.assistantDisplayText }],
          },
        ]),
        {
          type: "user_input" as const,
          content: [{ type: "text" as const, text: enrichedPrompt }],
        },
      ];

      const callModel = async (model: string, thinkingLevel: "low" | "minimal") => {
        const interaction = await ai.interactions.create({
          model,
          input: inputTurns,
          system_instruction: JARVIS_SYSTEM_INSTRUCTION,
          generation_config: {
            thinking_level: thinkingLevel,
            max_output_tokens: 4096,
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: JARVIS_RESPONSE_SCHEMA,
          },
          store: false,
        });
        return interaction.output_text?.trim() || "";
      };

      let jsonText = "";
      try {
        jsonText = await withTimeout(callModel("gemini-4-hydrogen", "low"), PRIMARY_TIMEOUT_MS);
      } catch (primaryErr) {
        if (!isTransientError(primaryErr)) {
          throw primaryErr;
        }
        console.warn("Primary Gemini model failed transiently; falling back:", primaryErr);
        jsonText = await withTimeout(
          callModel("gemini-3.5-flash-lite", "minimal"),
          FALLBACK_TIMEOUT_MS
        );
      }

      if (!jsonText) {
        res.status(502).json({ error: "JARVIS received an empty response from Gemini." });
        return;
      }

      const parsed = JSON.parse(jsonText);
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to reach JARVIS AI right now.";
      console.error("JARVIS command error:", err);
      if (msg === "MISSING_GEMINI_API_KEY") {
        res.status(500).json({
          error: "Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      if (msg.toLowerCase().includes("api_key_invalid") || msg.toLowerCase().includes("permission_denied")) {
        res.status(403).json({
          error: "Invalid or unauthorized Gemini API key. Please verify GEMINI_API_KEY in Settings > Secrets.",
        });
        return;
      }
      if (msg.toLowerCase().includes("timeout") || msg.toLowerCase().includes("network")) {
        res.status(504).json({
          error: "Network connection issue. Please check your internet and try again.",
        });
        return;
      }
      res.status(500).json({ error: msg });
    }
  });

  app.get("/api/weather", async (req, res) => {
    try {
      const rawCity = typeof req.query.city === "string" ? req.query.city.trim() : "";
      const targetCity = rawCity || "Islamabad";

      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        targetCity
      )}&count=1&language=en`;
      const geoResp = await fetch(geoUrl, { signal: AbortSignal.timeout(10_000) });
      if (!geoResp.ok) {
        res.status(502).json({ error: "Weather geocoding service failed." });
        return;
      }
      const geoData = (await geoResp.json()) as {
        results?: Array<{ name: string; country?: string; latitude: number; longitude: number }>;
      };
      const geo = geoData.results?.[0];
      if (!geo) {
        res.status(404).json({ error: `Could not find weather location for "${targetCity}".` });
        return;
      }

      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}&current=temperature_2m,weather_code,wind_speed_10m`;
      const forecastResp = await fetch(forecastUrl, { signal: AbortSignal.timeout(10_000) });
      if (!forecastResp.ok) {
        res.status(502).json({ error: "Weather forecast service failed." });
        return;
      }
      const forecastData = (await forecastResp.json()) as {
        current?: { temperature_2m: number; weather_code: number; wind_speed_10m: number };
      };
      const current = forecastData.current;
      if (!current) {
        res.status(502).json({ error: "Weather data unavailable." });
        return;
      }

      const displayCity = [geo.name, geo.country].filter(Boolean).join(", ");
      res.json({
        city: displayCity,
        temperatureCelsius: current.temperature_2m,
        condition: mapWmoCode(current.weather_code),
        windKmh: current.wind_speed_10m,
      });
    } catch (err) {
      console.error("Weather API error:", err);
      res.status(500).json({ error: "Unable to retrieve live weather right now." });
    }
  });

  if (isProduction) {
    const distDir = path.join(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`JARVIS server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer();
