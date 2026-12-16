import {
  AUTO_BEST_VOICE_ID,
  DetectedLanguage,
  SpeechLanguage,
  SpeechSegment,
  VoiceProfile,
} from "../types/jarvis";

export interface WakeWordResult {
  triggered: boolean;
  remainderCommand: string;
}

const FEMALE_HINT_TOKENS = [
  "female",
  "woman",
  "girl",
  "sfg",
  "tpf",
  "iob",
  "iol",
  "sfb",
  "sfh",
  "gba",
  "rjs",
  "esd",
  "neural",
  "wavenet",
  "aria",
  "jenny",
  "samantha",
  "karen",
  "moira",
  "veena",
  "lekha",
  "zoya",
  "uzma",
  "noor",
  "fatima",
  "zira",
  "hazel",
  "susan",
  "victoria",
  "kate",
  "serena",
  "tessa",
  "fiona",
  "ava",
  "allison",
  "sara",
  "neerja",
  "heera",
  "kalpana",
];

const MALE_HINT_TOKENS = [
  "male",
  "man",
  "iom",
  "iog",
  "sfb-m",
  "tpd",
  "iom-local",
  "gbb",
  "rjm",
  "asad",
  "salman",
  "daniel",
  "alex",
  "fred",
  "david",
  "mark",
  "george",
  "james",
  "rishi",
  "aaron",
];

export const VoiceProfileSelector = {
  isLikelyFemaleVoice(voiceName: string, extraTokens: string[] = []): boolean {
    const normalized = `${voiceName} ${extraTokens.join(" ")}`.toLowerCase();
    const hasMaleOnly = MALE_HINT_TOKENS.some(
      (token) => normalized.includes(token) && !normalized.includes("female")
    );
    if (hasMaleOnly) return false;
    return FEMALE_HINT_TOKENS.some((token) => normalized.includes(token));
  },

  scoreVoice(profile: VoiceProfile, preferredLocales: string[]): number {
    let score = profile.qualityScore;
    if (profile.isFemaleLikely) score += 1000;
    if (!profile.isNetworkRequired) score += 120;
    const localeLower = profile.localeTag.toLowerCase();
    preferredLocales.forEach((target, index) => {
      if (localeLower.startsWith(target.toLowerCase())) {
        score += (preferredLocales.length - index) * 80;
      }
    });
    return score;
  },

  selectBestVoice(
    voices: VoiceProfile[],
    selectedVoiceId: string,
    preferredLocales: string[]
  ): VoiceProfile | null {
    if (voices.length === 0) return null;
    if (selectedVoiceId !== AUTO_BEST_VOICE_ID) {
      const exact = voices.find((v) => v.id === selectedVoiceId);
      if (exact) return exact;
    }
    return voices.reduce<VoiceProfile | null>((best, curr) => {
      if (!best) return curr;
      return VoiceProfileSelector.scoreVoice(curr, preferredLocales) >
        VoiceProfileSelector.scoreVoice(best, preferredLocales)
        ? curr
        : best;
    }, null);
  },

  buildFriendlyVoiceLabel(
    rawName: string,
    localeTag: string,
    isFemale: boolean,
    qualityLabel: string
  ): string {
    const lowerTag = localeTag.toLowerCase();
    let cleanRegion = localeTag;
    if (lowerTag === "ur-pk") cleanRegion = "Urdu (Pakistan)";
    else if (lowerTag === "ur-in") cleanRegion = "Urdu (India)";
    else if (lowerTag === "en-pk") cleanRegion = "English (Pakistan)";
    else if (lowerTag === "en-gb") cleanRegion = "English (UK)";
    else if (lowerTag === "en-us") cleanRegion = "English (US)";
    else if (lowerTag === "en-au") cleanRegion = "English (AU)";
    else if (lowerTag === "en-in") cleanRegion = "English (IN)";

    const tag = isFemale ? "Female" : "Standard";
    const cleanedName = rawName.split(" - ")[0].trim();
    const shortSuffix =
      cleanedName && cleanedName.length <= 18 ? `, ${cleanedName}` : "";
    return `${cleanRegion} · ${tag} (${qualityLabel}${shortSuffix})`;
  },
};

const URDU_SCRIPT_REGEX = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_WORD_REGEX = /[A-Za-z]+/g;

const ROMAN_URDU_KEYWORDS = new Set([
  "karo",
  "kardo",
  "karna",
  "karni",
  "karne",
  "kholo",
  "khol",
  "batao",
  "bata",
  "mujhe",
  "mera",
  "meri",
  "mere",
  "aaj",
  "kal",
  "likh",
  "likho",
  "chalao",
  "sunao",
  "sun",
  "band",
  "chahiye",
  "hai",
  "hain",
  "ho",
  "hoon",
  "kya",
  "kaise",
  "kitna",
  "kitni",
  "kam",
  "zyada",
  "tez",
  "ahista",
  "shukriya",
  "meherbani",
  "bhai",
  "yaar",
  "zaroor",
  "bilkul",
  "salam",
  "assalamualaikum",
  "assalam",
  "walaikum",
  "theek",
  "acha",
  "achha",
  "dikhao",
  "bhejo",
  "kar",
  "do",
  "ko",
  "ka",
  "ki",
  "ke",
  "ek",
  "se",
  "mein",
  "khat",
  "chutti",
  "mausam",
  "waqt",
  "subah",
  "shaam",
  "raat",
  "naam",
  "ghar",
  "paani",
  "madad",
  "shuru",
  "jaldi",
  "abhi",
  "yahan",
  "wahan",
  "pehle",
  "baad",
  "samajh",
  "dekho",
  "suno",
  "bolo",
  "parho",
  "haan",
  "nahi",
  "barha",
]);

const WAKE_WORD_PATTERNS = [
  /^\s*(?:hey|hi|ok|okay|hello)?\s*jarvis[,:.!?\s]*(.*)$/i,
  /^\s*(?:ہائے|ہیلو|اوکے)?\s*جاروس[,،:.!?\s]*(.*)$/,
];

function isUrduCharCode(code: number): boolean {
  return (
    (code >= 0x0600 && code <= 0x06ff) ||
    (code >= 0x0750 && code <= 0x077f) ||
    (code >= 0xfb50 && code <= 0xfdff) ||
    (code >= 0xfe70 && code <= 0xfeff)
  );
}

export const BilingualLanguageHelper = {
  hasUrduScript(text: string): boolean {
    return URDU_SCRIPT_REGEX.test(text);
  },

  detectLanguage(input: string): DetectedLanguage {
    const trimmed = input.trim();
    if (!trimmed) return "ENGLISH";

    const hasUrdu = URDU_SCRIPT_REGEX.test(trimmed);
    const latinWords = (trimmed.match(LATIN_WORD_REGEX) ?? []).map((w) =>
      w.toLowerCase()
    );

    if (hasUrdu && latinWords.length > 0) {
      return "MIXED_URDU_ENGLISH";
    }
    if (hasUrdu) {
      return "URDU";
    }

    const romanHits = latinWords.filter((w) => ROMAN_URDU_KEYWORDS.has(w)).length;
    const nonRomanEnglishHits = latinWords.filter(
      (w) => !ROMAN_URDU_KEYWORDS.has(w) && w !== "jarvis"
    ).length;

    if (romanHits > 0 && nonRomanEnglishHits > 0) return "MIXED_URDU_ENGLISH";
    if (romanHits > 0) return "ROMAN_URDU";
    return "ENGLISH";
  },

  splitIntoSpeechSegments(
    text: string,
    defaultLatinLanguage: SpeechLanguage = "ENGLISH"
  ): SpeechSegment[] {
    const trimmed = text.trim();
    if (!trimmed) return [];

    const segments: SpeechSegment[] = [];
    let buffer = "";
    let currentLang: SpeechLanguage | null = null;

    const flush = () => {
      const content = buffer.trim();
      if (content && currentLang) {
        segments.push({ text: content, language: currentLang });
      }
      buffer = "";
    };

    for (const ch of trimmed) {
      const code = ch.charCodeAt(0);
      let charLang: SpeechLanguage | null = null;
      if (isUrduCharCode(code)) {
        charLang = "URDU";
      } else if ((ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")) {
        charLang = defaultLatinLanguage;
      } else {
        charLang = currentLang;
      }

      if (currentLang === null) {
        currentLang = charLang ?? defaultLatinLanguage;
      } else if (charLang !== null && charLang !== currentLang) {
        flush();
        currentLang = charLang;
      }
      buffer += ch;
    }
    flush();
    return segments;
  },

  parseWakeWord(transcript: string): WakeWordResult {
    const normalized = transcript.trim();
    if (!normalized) return { triggered: false, remainderCommand: "" };
    for (const pattern of WAKE_WORD_PATTERNS) {
      const match = pattern.exec(normalized);
      if (match) {
        return {
          triggered: true,
          remainderCommand: (match[1] ?? "").trim(),
        };
      }
    }
    return { triggered: false, remainderCommand: "" };
  },
};
