# JARVIS

Bilingual Urdu and English Personal AI Voice Assistant with a natural female voice, rewritten as a React + Express web application.

## Features

- **Assistant**: Holographic voice orb with microphone audio reactivity, Web Speech API recognition (Urdu, Roman Urdu, and English), quick bilingual prompt chips, live conversation feed, and pinned command input bar.
- **Bilingual Female TTS**: Automatic Urdu/English script segmentation using the Web Speech Synthesis API with female voice scoring, speed/pitch/volume controls, and live voice preview.
- **History**: Persistent conversation history stored in `localStorage` with language filtering (`All`, `اردو`, `Roman Urdu`, `English`, `Urdu + EN`), replay, copy, delete, and clear actions.
- **Voice & Language Studio**: Language switching preferences (`Auto Bilingual`, `Urdu Priority`, `Roman Urdu + English`, `English Priority`), `"Hey Jarvis"` active wake word mode, and per-language voice selection.
- **Device & Web Actions**: Live weather via Open-Meteo (`/api/weather`), battery status inspection, in-app brightness adjustment, email drafting with clipboard copy and `mailto:` launch, and web app / phone dialer quick links.

## Development

```bash
npm install
npm run dev
```

Configure `GEMINI_API_KEY` on the server environment for AI responses via `/api/jarvis/command`.
