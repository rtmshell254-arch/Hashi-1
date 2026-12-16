import {
  LanguagePreference,
  SpeechSegment,
  VoiceProfile,
  VoiceSettings,
} from "../types/jarvis";
import {
  BilingualLanguageHelper,
  VoiceProfileSelector,
} from "../utils/bilingualHelper";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class WebTtsEngine {
  private rawVoicesById = new Map<string, SpeechSynthesisVoice>();
  private activeToken = 0;

  isSupported(): boolean {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }

  loadVoices(): {
    ready: boolean;
    englishVoices: VoiceProfile[];
    urduVoices: VoiceProfile[];
  } {
    if (!this.isSupported()) {
      return { ready: false, englishVoices: [], urduVoices: [] };
    }
    const allVoices = window.speechSynthesis.getVoices();
    this.rawVoicesById.clear();
    allVoices.forEach((v) => {
      const id = v.voiceURI || v.name;
      this.rawVoicesById.set(id, v);
    });

    const profiles: VoiceProfile[] = allVoices.map((v) => {
      const id = v.voiceURI || v.name;
      const localeTag = v.lang || "en-US";
      const langCode = localeTag.split(/[-_]/)[0].toLowerCase();
      const isFemale = VoiceProfileSelector.isLikelyFemaleVoice(v.name, [v.voiceURI]);
      const isNetwork = !v.localService;
      const qualityScore = isNetwork ? 400 : 300;
      const qualityLabel = isNetwork ? "Cloud" : "HD";
      return {
        id,
        displayName: VoiceProfileSelector.buildFriendlyVoiceLabel(
          v.name,
          localeTag,
          isFemale,
          qualityLabel
        ),
        localeTag,
        languageCode: langCode,
        qualityScore,
        isFemaleLikely: isFemale,
        isNetworkRequired: isNetwork,
        qualityLabel,
      };
    });

    const enPreferred = ["en-US", "en-GB", "en-PK", "en-AU", "en-IN", "en"];
    const urPreferred = ["ur-PK", "ur-IN", "ur"];

    const englishVoices = profiles
      .filter((p) => p.languageCode === "en")
      .sort(
        (a, b) =>
          VoiceProfileSelector.scoreVoice(b, enPreferred) -
          VoiceProfileSelector.scoreVoice(a, enPreferred)
      );

    const urduVoices = profiles
      .filter((p) => p.languageCode === "ur")
      .sort(
        (a, b) =>
          VoiceProfileSelector.scoreVoice(b, urPreferred) -
          VoiceProfileSelector.scoreVoice(a, urPreferred)
      );

    return {
      ready: true,
      englishVoices,
      urduVoices,
    };
  }

  speakSegments(params: {
    segments: SpeechSegment[];
    settings: VoiceSettings;
    englishVoices: VoiceProfile[];
    urduVoices: VoiceProfile[];
    onStart?: () => void;
    onDone?: () => void;
    onError?: (err: string) => void;
  }): void {
    const {
      segments,
      settings,
      englishVoices,
      urduVoices,
      onStart,
      onDone,
      onError,
    } = params;

    if (!this.isSupported()) {
      onError?.("Text-to-speech engine is not available in this browser.");
      return;
    }

    const cleanSegments = segments.filter((s) => s.text.trim().length > 0);
    if (cleanSegments.length === 0) {
      onDone?.();
      return;
    }

    this.stop();
    const token = ++this.activeToken;

    const selectedEn = VoiceProfileSelector.selectBestVoice(
      englishVoices,
      settings.selectedEnglishVoiceId,
      ["en-US", "en-GB", "en-PK", "en-AU", "en"]
    );
    const selectedUr = VoiceProfileSelector.selectBestVoice(
      urduVoices,
      settings.selectedUrduVoiceId,
      ["ur-PK", "ur-IN", "ur"]
    );

    let index = 0;
    let started = false;

    const speakNext = () => {
      if (token !== this.activeToken) return;
      if (index >= cleanSegments.length) {
        onDone?.();
        return;
      }

      const seg = cleanSegments[index++];
      const utterance = new SpeechSynthesisUtterance(seg.text);
      utterance.rate = Math.min(1.8, Math.max(0.5, settings.speechSpeed));
      utterance.pitch = Math.min(1.5, Math.max(0.6, settings.speechPitch));
      utterance.volume = Math.min(1.0, Math.max(0.0, settings.voiceVolume));

      const targetProfile =
        seg.language === "URDU" ? selectedUr ?? selectedEn : selectedEn;
      if (targetProfile) {
        const rawVoice = this.rawVoicesById.get(targetProfile.id);
        if (rawVoice) {
          utterance.voice = rawVoice;
          utterance.lang = rawVoice.lang;
        }
      }
      if (!utterance.voice) {
        utterance.lang = seg.language === "URDU" ? "ur-PK" : "en-US";
      }

      utterance.onstart = () => {
        if (token !== this.activeToken) return;
        if (!started) {
          started = true;
          onStart?.();
        }
      };
      utterance.onend = () => {
        if (token !== this.activeToken) return;
        speakNext();
      };
      utterance.onerror = (ev) => {
        if (token !== this.activeToken) return;
        if (ev.error === "canceled" || ev.error === "interrupted") return;
        onError?.(`Voice playback error (${ev.error}).`);
      };

      window.speechSynthesis.speak(utterance);
    };

    speakNext();
  }

  previewVoice(params: {
    sampleText: string;
    settings: VoiceSettings;
    englishVoices: VoiceProfile[];
    urduVoices: VoiceProfile[];
    onStart?: () => void;
    onDone?: () => void;
    onError?: (err: string) => void;
  }): void {
    const segments = BilingualLanguageHelper.splitIntoSpeechSegments(
      params.sampleText
    );
    this.speakSegments({ ...params, segments });
  }

  stop(): void {
    this.activeToken++;
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
  }
}

export class WebSpeechRecognizerEngine {
  private recognition: SpeechRecognitionLike | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private rmsRafId: number | null = null;

  isAvailable(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  async checkMicPermission(): Promise<{
    granted: boolean;
    permanentlyDenied: boolean;
  }> {
    if (!navigator.permissions?.query) {
      return { granted: true, permanentlyDenied: false };
    }
    try {
      const status = await navigator.permissions.query({
        name: "microphone" as PermissionName,
      });
      return {
        granted: status.state === "granted",
        permanentlyDenied: status.state === "denied",
      };
    } catch {
      return { granted: false, permanentlyDenied: false };
    }
  }

  async requestMicPermission(): Promise<{
    granted: boolean;
    permanentlyDenied: boolean;
  }> {
    if (!navigator.mediaDevices?.getUserMedia) {
      return { granted: false, permanentlyDenied: false };
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      return { granted: true, permanentlyDenied: false };
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      const denied = name === "NotAllowedError" || name === "PermissionDeniedError";
      return { granted: false, permanentlyDenied: denied };
    }
  }

  private async startRmsMeter(onRmsChanged: (rms: number) => void) {
    this.stopRmsMeter();
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaStream = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      this.analyser = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const val = (data[i] - 128) / 128;
          sum += val * val;
        }
        const rms = Math.sqrt(sum / data.length);
        onRmsChanged(Math.min(12, Math.max(0, rms * 36)));
        this.rmsRafId = requestAnimationFrame(tick);
      };
      this.rmsRafId = requestAnimationFrame(tick);
    } catch {
      // Ignore audio meter failures
    }
  }

  private stopRmsMeter() {
    if (this.rmsRafId !== null) {
      cancelAnimationFrame(this.rmsRafId);
      this.rmsRafId = null;
    }
    this.analyser = null;
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => undefined);
      this.audioCtx = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
  }

  startListening(params: {
    languagePreference: LanguagePreference;
    wakeWordMode: boolean;
    onReadyForSpeech: () => void;
    onRmsChanged: (rms: number) => void;
    onPartialResult: (partial: string) => void;
    onFinalResult: (transcript: string, wasWakePass: boolean) => void;
    onError: (errorMsg: string, wasWakePass: boolean) => void;
  }): void {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      params.onError(
        "Speech recognition is not supported in this browser. You can type commands below.",
        params.wakeWordMode
      );
      return;
    }

    this.cancelAndDestroy();

    const recognition = new Ctor();
    this.recognition = recognition;

    const locale =
      params.languagePreference === "URDU_PRIORITY"
        ? "ur-PK"
        : params.languagePreference === "ENGLISH_PRIORITY"
          ? "en-US"
          : "en-PK";

    recognition.lang = locale;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.maxAlternatives = 3;

    let finalTranscript = "";
    let deliveredFinal = false;

    recognition.onstart = () => {
      params.onReadyForSpeech();
      if (!params.wakeWordMode) {
        void this.startRmsMeter(params.onRmsChanged);
      }
    };

    recognition.onresult = (event) => {
      let interim = "";
      let finals = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? "";
        if (res.isFinal) {
          finals += `${text} `;
        } else {
          interim += `${text} `;
        }
      }
      if (finals.trim()) {
        finalTranscript = finals.trim();
      }
      const preview = (finals + interim).trim();
      if (preview) {
        params.onPartialResult(preview);
      }
    };

    recognition.onerror = (event) => {
      this.stopRmsMeter();
      deliveredFinal = true;
      const code = event.error;
      let message = `Speech recognition error (${code}).`;
      if (code === "not-allowed" || code === "service-not-allowed") {
        message =
          "Microphone permission denied. Please grant audio permission to speak.";
      } else if (code === "network") {
        message =
          "Speech recognition requires an active network connection.";
      } else if (code === "no-speech") {
        message = params.wakeWordMode
          ? ""
          : "No speech detected. Tap the orb to speak.";
      } else if (code === "audio-capture") {
        message = "Audio recording error. Check microphone availability.";
      } else if (code === "aborted") {
        message = "";
      }
      params.onError(message, params.wakeWordMode);
    };

    recognition.onend = () => {
      this.stopRmsMeter();
      params.onRmsChanged(0);
      if (!deliveredFinal) {
        deliveredFinal = true;
        params.onFinalResult(finalTranscript.trim(), params.wakeWordMode);
      }
    };

    try {
      recognition.start();
    } catch {
      this.stopRmsMeter();
      params.onError("Unable to start voice recognition.", params.wakeWordMode);
    }
  }

  stopListening(): void {
    this.stopRmsMeter();
    try {
      this.recognition?.stop();
    } catch {
      // ignore
    }
  }

  cancelAndDestroy(): void {
    this.stopRmsMeter();
    if (this.recognition) {
      try {
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
  }
}
