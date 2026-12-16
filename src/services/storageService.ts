import {
  ConversationTurn,
  DEFAULT_VOICE_SETTINGS,
  VoiceSettings,
} from "../types/jarvis";

const SETTINGS_STORAGE_KEY = "jarvis_voice_settings_v1";
const HISTORY_STORAGE_KEY = "jarvis_conversation_turns_v1";
const MAX_STORED_TURNS = 100;

export function loadVoiceSettings(): VoiceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_VOICE_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<VoiceSettings>;
    return {
      selectedEnglishVoiceId:
        parsed.selectedEnglishVoiceId ?? DEFAULT_VOICE_SETTINGS.selectedEnglishVoiceId,
      selectedUrduVoiceId:
        parsed.selectedUrduVoiceId ?? DEFAULT_VOICE_SETTINGS.selectedUrduVoiceId,
      speechSpeed: Math.min(
        1.5,
        Math.max(0.6, parsed.speechSpeed ?? DEFAULT_VOICE_SETTINGS.speechSpeed)
      ),
      speechPitch: Math.min(
        1.35,
        Math.max(0.75, parsed.speechPitch ?? DEFAULT_VOICE_SETTINGS.speechPitch)
      ),
      voiceVolume: Math.min(
        1.0,
        Math.max(0.0, parsed.voiceVolume ?? DEFAULT_VOICE_SETTINGS.voiceVolume)
      ),
      languagePreference:
        parsed.languagePreference ?? DEFAULT_VOICE_SETTINGS.languagePreference,
      wakeWordEnabled: Boolean(
        parsed.wakeWordEnabled ?? DEFAULT_VOICE_SETTINGS.wakeWordEnabled
      ),
      voiceResponseEnabled:
        parsed.voiceResponseEnabled ?? DEFAULT_VOICE_SETTINGS.voiceResponseEnabled,
    };
  } catch {
    return { ...DEFAULT_VOICE_SETTINGS };
  }
}

export function saveVoiceSettings(settings: VoiceSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadConversationTurns(): ConversationTurn[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as ConversationTurn[])
      .slice(0, MAX_STORED_TURNS)
      .sort((a, b) => b.timestampMillis - a.timestampMillis);
  } catch {
    return [];
  }
}

export function saveConversationTurns(turns: ConversationTurn[]): void {
  try {
    const trimmed = turns
      .slice()
      .sort((a, b) => b.timestampMillis - a.timestampMillis)
      .slice(0, MAX_STORED_TURNS);
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}
