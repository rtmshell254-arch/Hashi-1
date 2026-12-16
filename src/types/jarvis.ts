export type LanguagePreference =
  | "AUTO_BILINGUAL"
  | "URDU_PRIORITY"
  | "ROMAN_URDU_MIX"
  | "ENGLISH_PRIORITY";

export const LANGUAGE_PREFERENCE_META: Record<
  LanguagePreference,
  { displayLabel: string; shortLabel: string }
> = {
  AUTO_BILINGUAL: { displayLabel: "Auto Bilingual (Urdu + EN)", shortLabel: "Auto" },
  URDU_PRIORITY: { displayLabel: "Urdu Priority (اردو)", shortLabel: "اردو" },
  ROMAN_URDU_MIX: { displayLabel: "Roman Urdu + English", shortLabel: "Roman+EN" },
  ENGLISH_PRIORITY: { displayLabel: "English Priority", shortLabel: "English" },
};

export const LANGUAGE_PREFERENCE_ORDER: LanguagePreference[] = [
  "AUTO_BILINGUAL",
  "URDU_PRIORITY",
  "ROMAN_URDU_MIX",
  "ENGLISH_PRIORITY",
];

export type DetectedLanguage =
  | "URDU"
  | "ROMAN_URDU"
  | "ENGLISH"
  | "MIXED_URDU_ENGLISH";

export const DETECTED_LANGUAGE_BADGE: Record<DetectedLanguage, string> = {
  URDU: "اردو",
  ROMAN_URDU: "Roman Urdu",
  ENGLISH: "English",
  MIXED_URDU_ENGLISH: "Urdu + EN",
};

export const DETECTED_LANGUAGE_ORDER: DetectedLanguage[] = [
  "URDU",
  "ROMAN_URDU",
  "ENGLISH",
  "MIXED_URDU_ENGLISH",
];

export type SpeechLanguage = "URDU" | "ENGLISH";

export interface SpeechSegment {
  text: string;
  language: SpeechLanguage;
}

export type AssistantStatus =
  | "IDLE"
  | "WAKE_LISTENING"
  | "LISTENING"
  | "THINKING"
  | "SPEAKING";

export type JarvisIntentType =
  | "OPEN_APP"
  | "CALL_CONTACT"
  | "CHECK_BATTERY"
  | "ADJUST_BRIGHTNESS"
  | "CHECK_WEATHER"
  | "DRAFT_EMAIL"
  | "OPEN_SETTINGS"
  | "CLEAR_HISTORY"
  | "GENERAL_CHAT";

export interface VoiceProfile {
  id: string;
  displayName: string;
  localeTag: string;
  languageCode: string;
  qualityScore: number;
  isFemaleLikely: boolean;
  isNetworkRequired: boolean;
  qualityLabel: string;
}

export const AUTO_BEST_VOICE_ID = "auto_best_female";

export interface VoiceSettings {
  selectedEnglishVoiceId: string;
  selectedUrduVoiceId: string;
  speechSpeed: number;
  speechPitch: number;
  voiceVolume: number;
  languagePreference: LanguagePreference;
  wakeWordEnabled: boolean;
  voiceResponseEnabled: boolean;
}

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  selectedEnglishVoiceId: AUTO_BEST_VOICE_ID,
  selectedUrduVoiceId: AUTO_BEST_VOICE_ID,
  speechSpeed: 0.98,
  speechPitch: 1.06,
  voiceVolume: 0.95,
  languagePreference: "AUTO_BILINGUAL",
  wakeWordEnabled: false,
  voiceResponseEnabled: true,
};

export type DeviceActionCard =
  | {
      kind: "BatteryInfo";
      percentage: number;
      isCharging: boolean;
    }
  | {
      kind: "AppLaunch";
      appName: string;
      launched: boolean;
      detail: string;
      launchUrl?: string;
    }
  | {
      kind: "ContactCall";
      contactName: string;
      phoneNumber: string | null;
      launchedDialer: boolean;
      needsContactsPermission?: boolean;
      dialUrl?: string;
    }
  | {
      kind: "BrightnessAdjusted";
      percent: number;
      systemWide: boolean;
    }
  | {
      kind: "WeatherReport";
      city: string;
      temperatureCelsius: number;
      condition: string;
      windKmh: number;
    }
  | {
      kind: "EmailDraft";
      recipient: string;
      subject: string;
      body: string;
    };

export interface ConversationTurn {
  id: number;
  userText: string;
  assistantDisplayText: string;
  assistantSpokenText: string;
  detectedLanguage: DetectedLanguage;
  intentType: JarvisIntentType;
  timestampMillis: number;
  actionCard?: DeviceActionCard | null;
  isError: boolean;
}

export interface JarvisAiResponse {
  detectedLanguage: DetectedLanguage;
  intentType: JarvisIntentType;
  actionTarget: string;
  actionSecondary: string;
  spokenReply: string;
  displayReply: string;
  speechSegments: SpeechSegment[];
}

export type JarvisTab = "assistant" | "history" | "voice_settings";
