import { useCallback, useEffect, useRef, useState } from "react";
import {
  AssistantStatus,
  ConversationTurn,
  DetectedLanguage,
  DeviceActionCard,
  JarvisAiResponse,
  JarvisIntentType,
  JarvisTab,
  LanguagePreference,
  SpeechSegment,
  VoiceProfile,
  VoiceSettings,
} from "../types/jarvis";
import { BilingualLanguageHelper } from "../utils/bilingualHelper";
import {
  loadConversationTurns,
  loadVoiceSettings,
  saveConversationTurns,
  saveVoiceSettings,
} from "../services/storageService";
import {
  WebSpeechRecognizerEngine,
  WebTtsEngine,
} from "../services/speechService";
import { DeviceActionExecutor } from "../services/deviceActionExecutor";

export interface JarvisControllerState {
  activeTab: JarvisTab;
  status: AssistantStatus;
  partialTranscript: string;
  rmsDb: number;
  hasMicPermission: boolean;
  micPermissionDeniedPermanently: boolean;
  isOnline: boolean;
  ttsReady: boolean;
  speechRecognizerAvailable: boolean;
  availableEnglishVoices: VoiceProfile[];
  availableUrduVoices: VoiceProfile[];
  settings: VoiceSettings;
  turns: ConversationTurn[];
  statusBannerMessage: string | null;
  errorMessage: string | null;
  windowBrightness: number;
}

export function useJarvisController() {
  const ttsRef = useRef<WebTtsEngine | null>(null);
  const sttRef = useRef<WebSpeechRecognizerEngine | null>(null);
  const wakeRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commandAbortRef = useRef<AbortController | null>(null);

  if (!ttsRef.current) ttsRef.current = new WebTtsEngine();
  if (!sttRef.current) sttRef.current = new WebSpeechRecognizerEngine();

  const [state, setState] = useState<JarvisControllerState>(() => ({
    activeTab: "assistant",
    status: "IDLE",
    partialTranscript: "",
    rmsDb: 0,
    hasMicPermission: true,
    micPermissionDeniedPermanently: false,
    isOnline: DeviceActionExecutor.isOnline(),
    ttsReady: false,
    speechRecognizerAvailable: sttRef.current?.isAvailable() ?? false,
    availableEnglishVoices: [],
    availableUrduVoices: [],
    settings: loadVoiceSettings(),
    turns: loadConversationTurns(),
    statusBannerMessage: null,
    errorMessage: null,
    windowBrightness: 1,
  }));

  const stateRef = useRef(state);
  stateRef.current = state;

  const clearWakeTimer = useCallback(() => {
    if (wakeRestartTimerRef.current) {
      clearTimeout(wakeRestartTimerRef.current);
      wakeRestartTimerRef.current = null;
    }
  }, []);

  // Load TTS voices + listen for voice list changes
  useEffect(() => {
    const tts = ttsRef.current;
    if (!tts) return;

    const refreshVoices = () => {
      const loaded = tts.loadVoices();
      setState((prev) => ({
        ...prev,
        ttsReady: loaded.ready,
        availableEnglishVoices: loaded.englishVoices,
        availableUrduVoices: loaded.urduVoices,
      }));
    };

    refreshVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener(
          "voiceschanged",
          refreshVoices
        );
      };
    }
  }, []);

  // Check initial microphone permission & online/offline listeners
  useEffect(() => {
    const stt = sttRef.current;
    stt?.checkMicPermission().then(({ granted, permanentlyDenied }) => {
      setState((prev) => ({
        ...prev,
        hasMicPermission: granted,
        micPermissionDeniedPermanently: permanentlyDenied,
      }));
    });

    const onOnline = () => setState((prev) => ({ ...prev, isOnline: true }));
    const onOffline = () => setState((prev) => ({ ...prev, isOnline: false }));
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearWakeTimer();
      stt?.cancelAndDestroy();
      ttsRef.current?.stop();
    };
  }, [clearWakeTimer]);

  const appendTurn = useCallback((turn: ConversationTurn) => {
    setState((prev) => {
      const next = [turn, ...prev.turns].slice(0, 100);
      saveConversationTurns(next);
      return { ...prev, turns: next };
    });
  }, []);

  const resumeWakeWordRef = useRef<() => void>(() => undefined);

  const speakSegments = useCallback(
    (segments: SpeechSegment[], forceSpeak = false) => {
      const cur = stateRef.current;
      const tts = ttsRef.current;
      if (
        (!cur.settings.voiceResponseEnabled && !forceSpeak) ||
        !tts ||
        !cur.ttsReady
      ) {
        setState((prev) => ({ ...prev, status: "IDLE" }));
        resumeWakeWordRef.current();
        return;
      }

      setState((prev) => ({ ...prev, status: "SPEAKING" }));
      tts.speakSegments({
        segments,
        settings: cur.settings,
        englishVoices: cur.availableEnglishVoices,
        urduVoices: cur.availableUrduVoices,
        onStart: () => setState((prev) => ({ ...prev, status: "SPEAKING" })),
        onDone: () => {
          setState((prev) => ({ ...prev, status: "IDLE" }));
          resumeWakeWordRef.current();
        },
        onError: (err) => {
          setState((prev) => ({
            ...prev,
            status: "IDLE",
            errorMessage: err,
          }));
          resumeWakeWordRef.current();
        },
      });
    },
    []
  );

  const handleOfflineCommand = useCallback(
    async (
      command: string,
      detectedLanguage: DetectedLanguage
    ): Promise<ConversationTurn> => {
      const lower = command.toLowerCase();
      const batteryInfo = await DeviceActionExecutor.getBatteryInfo();

      if (lower.includes("battery") || lower.includes("بیٹری")) {
        const reply =
          detectedLanguage === "ENGLISH"
            ? `Your battery is currently at ${batteryInfo.percentage} percent.`
            : `آپ کی بیٹری اس وقت ${batteryInfo.percentage} فیصد ہے۔`;
        return {
          id: Date.now(),
          userText: command,
          assistantDisplayText: reply,
          assistantSpokenText: reply,
          detectedLanguage,
          intentType: "CHECK_BATTERY",
          timestampMillis: Date.now(),
          actionCard: batteryInfo,
          isError: false,
        };
      }

      if (lower.includes("brightness")) {
        const currentPct = Math.round(stateRef.current.windowBrightness * 100);
        const adjusted = DeviceActionExecutor.computeBrightness(
          lower,
          currentPct
        );
        setState((prev) => ({
          ...prev,
          windowBrightness: adjusted.percent / 100,
        }));
        const reply = `Brightness adjusted to ${adjusted.percent} percent.`;
        return {
          id: Date.now(),
          userText: command,
          assistantDisplayText: reply,
          assistantSpokenText: reply,
          detectedLanguage,
          intentType: "ADJUST_BRIGHTNESS",
          timestampMillis: Date.now(),
          actionCard: {
            kind: "BrightnessAdjusted",
            percent: adjusted.percent,
            systemWide: adjusted.systemWide,
          },
          isError: false,
        };
      }

      if (
        lower.includes("whatsapp") ||
        lower.includes("youtube") ||
        lower.includes("settings")
      ) {
        const appTarget = lower.includes("whatsapp")
          ? "WhatsApp"
          : lower.includes("youtube")
            ? "YouTube"
            : "Settings";
        const result = DeviceActionExecutor.prepareAppLaunch(appTarget);
        const reply = result.launched ? `Opening ${appTarget}.` : result.detail;
        if (appTarget === "Settings") {
          setState((prev) => ({ ...prev, activeTab: "voice_settings" }));
        }
        return {
          id: Date.now(),
          userText: command,
          assistantDisplayText: reply,
          assistantSpokenText: reply,
          detectedLanguage,
          intentType: "OPEN_APP",
          timestampMillis: Date.now(),
          actionCard: result,
          isError: false,
        };
      }

      const offlineMsg =
        detectedLanguage === "ENGLISH"
          ? "No internet connection. Please connect to the internet for AI responses."
          : "انٹرنیٹ کنکشن دستیاب نہیں ہے۔ براہِ کرم انٹرنیٹ چیک کریں۔";
      return {
        id: Date.now(),
        userText: command,
        assistantDisplayText: offlineMsg,
        assistantSpokenText: offlineMsg,
        detectedLanguage,
        intentType: "GENERAL_CHAT",
        timestampMillis: Date.now(),
        isError: true,
      };
    },
    []
  );

  const executeIntentAction = useCallback(
    async (
      ai: JarvisAiResponse,
      batteryInfo: Extract<DeviceActionCard, { kind: "BatteryInfo" }>
    ): Promise<{
      spokenText: string;
      displayText: string;
      speechSegments: SpeechSegment[];
      actionCard: DeviceActionCard | null;
    }> => {
      const target = (ai.actionTarget || "").trim();
      const secondary = (ai.actionSecondary || "").trim();
      const defaultSpoken = (ai.spokenReply || ai.displayReply || "").trim();
      const defaultDisplay = (ai.displayReply || defaultSpoken).trim();
      const defaultSegments =
        ai.speechSegments?.length > 0
          ? ai.speechSegments
          : BilingualLanguageHelper.splitIntoSpeechSegments(defaultSpoken);

      switch (ai.intentType) {
        case "CHECK_BATTERY":
          return {
            spokenText: defaultSpoken,
            displayText: defaultDisplay,
            speechSegments: defaultSegments,
            actionCard: batteryInfo,
          };

        case "OPEN_APP": {
          const appResult = DeviceActionExecutor.prepareAppLaunch(target);
          if (appResult.appName === "Settings" && appResult.launched) {
            setState((prev) => ({ ...prev, activeTab: "voice_settings" }));
          }
          const spoken = appResult.launched
            ? defaultSpoken
            : ai.detectedLanguage === "ENGLISH"
              ? `${appResult.appName} is not available as a web launch on this device.`
              : `${appResult.appName} اس براؤزر میں براہِ راست دستیاب نہیں ہے۔`;
          return {
            spokenText: spoken,
            displayText: spoken,
            speechSegments:
              BilingualLanguageHelper.splitIntoSpeechSegments(spoken),
            actionCard: appResult,
          };
        }

        case "CALL_CONTACT": {
          const callResult = DeviceActionExecutor.prepareCallToContact(target);
          return {
            spokenText: defaultSpoken,
            displayText: defaultDisplay,
            speechSegments: defaultSegments,
            actionCard: callResult,
          };
        }

        case "ADJUST_BRIGHTNESS": {
          const curPct = Math.round(stateRef.current.windowBrightness * 100);
          const adjusted = DeviceActionExecutor.computeBrightness(
            target,
            curPct
          );
          setState((prev) => ({
            ...prev,
            windowBrightness: adjusted.percent / 100,
          }));
          return {
            spokenText: defaultSpoken,
            displayText: defaultDisplay,
            speechSegments: defaultSegments,
            actionCard: {
              kind: "BrightnessAdjusted",
              percent: adjusted.percent,
              systemWide: adjusted.systemWide,
            },
          };
        }

        case "CHECK_WEATHER": {
          const weather = await DeviceActionExecutor.getLiveWeather(target);
          if (weather) {
            const temp = Math.round(weather.temperatureCelsius);
            const spoken =
              ai.detectedLanguage === "ENGLISH"
                ? `Currently in ${weather.city}, it is ${temp} degrees Celsius with ${weather.condition.toLowerCase()}.`
                : `${weather.city} میں اس وقت درجہ حرارت ${temp} ڈگری سینٹی گریڈ ہے اور موسم ${weather.condition} ہے۔`;
            return {
              spokenText: spoken,
              displayText: `${spoken} (${Math.round(weather.windKmh)} km/h wind)`,
              speechSegments:
                BilingualLanguageHelper.splitIntoSpeechSegments(spoken),
              actionCard: weather,
            };
          }
          const fallbackMsg =
            ai.detectedLanguage === "ENGLISH"
              ? "I couldn't retrieve live weather data right now. Please check your connection."
              : "اس وقت لائیو موسم کی تفصیل حاصل نہیں ہو سکی۔ براہِ کرم انٹرنیٹ چیک کریں۔";
          return {
            spokenText: fallbackMsg,
            displayText: fallbackMsg,
            speechSegments:
              BilingualLanguageHelper.splitIntoSpeechSegments(fallbackMsg),
            actionCard: null,
          };
        }

        case "DRAFT_EMAIL": {
          const draft: DeviceActionCard = {
            kind: "EmailDraft",
            recipient: "",
            subject: target || "Professional Email",
            body: secondary || defaultDisplay,
          };
          return {
            spokenText: defaultSpoken,
            displayText: defaultDisplay,
            speechSegments: defaultSegments,
            actionCard: draft,
          };
        }

        default:
          return {
            spokenText: defaultSpoken,
            displayText: defaultDisplay,
            speechSegments: defaultSegments,
            actionCard: null,
          };
      }
    },
    []
  );

  const processOwnerCommand = useCallback(
    async (command: string) => {
      commandAbortRef.current?.abort();
      const controller = new AbortController();
      commandAbortRef.current = controller;

      const online = DeviceActionExecutor.isOnline();
      setState((prev) => ({
        ...prev,
        status: "THINKING",
        partialTranscript: "",
        rmsDb: 0,
        isOnline: online,
        errorMessage: null,
      }));

      const localLang = BilingualLanguageHelper.detectLanguage(command);

      try {
        if (!online) {
          const offlineTurn = await handleOfflineCommand(command, localLang);
          appendTurn(offlineTurn);
          if (!offlineTurn.isError) {
            const segments = BilingualLanguageHelper.splitIntoSpeechSegments(
              offlineTurn.assistantSpokenText
            );
            speakSegments(segments);
          } else {
            setState((prev) => ({
              ...prev,
              status: "IDLE",
              errorMessage: offlineTurn.assistantDisplayText,
            }));
          }
          return;
        }

        const batteryInfo = await DeviceActionExecutor.getBatteryInfo();
        const curState = stateRef.current;

        const resp = await fetch("/api/jarvis/command", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            userCommand: command,
            history: curState.turns.slice().reverse(),
            deviceContext: {
              batteryPercent: batteryInfo.percentage,
              isCharging: batteryInfo.isCharging,
              currentBrightnessPercent: Math.round(
                curState.windowBrightness * 100
              ),
              languagePreference: curState.settings.languagePreference,
            },
            localLangHint: localLang,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          throw new Error(data?.error || "Unable to reach JARVIS AI right now.");
        }

        const aiResponse = data as JarvisAiResponse;
        const executed = await executeIntentAction(aiResponse, batteryInfo);

        const turn: ConversationTurn = {
          id: Date.now(),
          userText: command,
          assistantDisplayText: executed.displayText,
          assistantSpokenText: executed.spokenText,
          detectedLanguage: aiResponse.detectedLanguage || localLang,
          intentType: (aiResponse.intentType || "GENERAL_CHAT") as JarvisIntentType,
          timestampMillis: Date.now(),
          actionCard: executed.actionCard,
          isError: false,
        };

        if (aiResponse.intentType === "CLEAR_HISTORY") {
          setState((prev) => {
            saveConversationTurns([]);
            return { ...prev, turns: [] };
          });
        } else {
          appendTurn(turn);
        }

        if (aiResponse.intentType === "OPEN_SETTINGS") {
          setState((prev) => ({ ...prev, activeTab: "voice_settings" }));
        }

        speakSegments(executed.speechSegments);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : "Unable to reach JARVIS AI right now.";
        const friendlyError =
          msg.toLowerCase().includes("network") ||
          msg.toLowerCase().includes("timeout") ||
          !DeviceActionExecutor.isOnline()
            ? "Network connection issue. Please check your internet and try again."
            : msg;

        appendTurn({
          id: Date.now(),
          userText: command,
          assistantDisplayText: friendlyError,
          assistantSpokenText: friendlyError,
          detectedLanguage: localLang,
          intentType: "GENERAL_CHAT",
          timestampMillis: Date.now(),
          isError: true,
        });
        setState((prev) => ({
          ...prev,
          status: "IDLE",
          errorMessage: friendlyError,
        }));
        resumeWakeWordRef.current();
      }
    },
    [appendTurn, executeIntentAction, handleOfflineCommand, speakSegments]
  );

  const startDirectListeningRef = useRef<() => void>(() => undefined);

  const startWakeWordLoop = useCallback(() => {
    const cur = stateRef.current;
    const stt = sttRef.current;
    if (
      !stt ||
      !stt.isAvailable() ||
      !cur.hasMicPermission ||
      !cur.settings.wakeWordEnabled
    ) {
      return;
    }
    if (
      cur.status === "LISTENING" ||
      cur.status === "THINKING" ||
      cur.status === "SPEAKING"
    ) {
      return;
    }
    setState((prev) => ({
      ...prev,
      status: "WAKE_LISTENING",
      partialTranscript: "",
    }));
    stt.startListening({
      languagePreference: cur.settings.languagePreference,
      wakeWordMode: true,
      onReadyForSpeech: () => undefined,
      onRmsChanged: (rms) => setState((prev) => ({ ...prev, rmsDb: rms })),
      onPartialResult: (partial) => {
        const wake = BilingualLanguageHelper.parseWakeWord(partial);
        if (wake.triggered && wake.remainderCommand) {
          setState((prev) => ({
            ...prev,
            partialTranscript: wake.remainderCommand,
          }));
        }
      },
      onFinalResult: (transcript) => {
        const wake = BilingualLanguageHelper.parseWakeWord(transcript);
        if (wake.triggered) {
          if (wake.remainderCommand) {
            void processOwnerCommand(wake.remainderCommand);
          } else {
            startDirectListeningRef.current();
          }
        } else {
          clearWakeTimer();
          wakeRestartTimerRef.current = setTimeout(() => {
            if (
              stateRef.current.settings.wakeWordEnabled &&
              stateRef.current.hasMicPermission &&
              stateRef.current.status === "WAKE_LISTENING"
            ) {
              startWakeWordLoop();
            }
          }, 450);
        }
      },
      onError: (errMsg) => {
        if (errMsg.toLowerCase().includes("permission")) {
          setState((prev) => ({
            ...prev,
            status: "IDLE",
            hasMicPermission: false,
            errorMessage: errMsg,
          }));
        } else {
          clearWakeTimer();
          wakeRestartTimerRef.current = setTimeout(() => {
            if (
              stateRef.current.settings.wakeWordEnabled &&
              stateRef.current.hasMicPermission &&
              stateRef.current.status === "WAKE_LISTENING"
            ) {
              startWakeWordLoop();
            }
          }, 550);
        }
      },
    });
  }, [clearWakeTimer, processOwnerCommand]);

  const resumeWakeWordIfEnabled = useCallback(() => {
    const cur = stateRef.current;
    if (cur.settings.wakeWordEnabled && cur.hasMicPermission) {
      clearWakeTimer();
      wakeRestartTimerRef.current = setTimeout(() => {
        if (stateRef.current.status === "IDLE") {
          startWakeWordLoop();
        }
      }, 650);
    }
  }, [clearWakeTimer, startWakeWordLoop]);

  resumeWakeWordRef.current = resumeWakeWordIfEnabled;

  const startDirectListening = useCallback(() => {
    clearWakeTimer();
    const stt = sttRef.current;
    if (!stt) return;

    setState((prev) => ({
      ...prev,
      status: "LISTENING",
      partialTranscript: "",
      rmsDb: 0,
      errorMessage: null,
    }));

    stt.startListening({
      languagePreference: stateRef.current.settings.languagePreference,
      wakeWordMode: false,
      onReadyForSpeech: () => undefined,
      onRmsChanged: (rms) => setState((prev) => ({ ...prev, rmsDb: rms })),
      onPartialResult: (partial) =>
        setState((prev) => ({ ...prev, partialTranscript: partial })),
      onFinalResult: (transcript) => {
        const cleaned = transcript.trim();
        if (!cleaned) {
          setState((prev) => ({
            ...prev,
            status: "IDLE",
            partialTranscript: "",
            rmsDb: 0,
          }));
          resumeWakeWordIfEnabled();
          return;
        }
        const wake = BilingualLanguageHelper.parseWakeWord(cleaned);
        const finalCommand =
          wake.triggered && wake.remainderCommand
            ? wake.remainderCommand
            : cleaned;
        void processOwnerCommand(finalCommand);
      },
      onError: (errMsg) => {
        setState((prev) => ({
          ...prev,
          status: "IDLE",
          partialTranscript: "",
          rmsDb: 0,
          errorMessage: errMsg || null,
        }));
        resumeWakeWordIfEnabled();
      },
    });
  }, [clearWakeTimer, processOwnerCommand, resumeWakeWordIfEnabled]);

  startDirectListeningRef.current = startDirectListening;

  const requestMicPermission = useCallback(async () => {
    const stt = sttRef.current;
    if (!stt) return;
    const res = await stt.requestMicPermission();
    setState((prev) => ({
      ...prev,
      hasMicPermission: res.granted,
      micPermissionDeniedPermanently: res.permanentlyDenied,
      errorMessage: res.granted ? null : prev.errorMessage,
    }));
    if (res.granted) {
      startDirectListening();
    }
  }, [startDirectListening]);

  const stopSpeaking = useCallback(() => {
    ttsRef.current?.stop();
    setState((prev) =>
      prev.status === "SPEAKING"
        ? { ...prev, status: "IDLE", rmsDb: 0 }
        : prev
    );
    resumeWakeWordIfEnabled();
  }, [resumeWakeWordIfEnabled]);

  const onMicButtonClicked = useCallback(() => {
    const cur = stateRef.current;
    if (!cur.speechRecognizerAvailable) {
      setState((prev) => ({
        ...prev,
        errorMessage:
          "Voice recognition is unavailable in this browser. Type your Urdu, Roman Urdu, or English command below.",
      }));
      return;
    }
    if (cur.status === "SPEAKING") {
      ttsRef.current?.stop();
      commandAbortRef.current?.abort();
      setState((prev) => ({
        ...prev,
        status: "IDLE",
        partialTranscript: "",
        rmsDb: 0,
      }));
      if (cur.hasMicPermission) startDirectListening();
      return;
    }
    if (cur.status === "LISTENING") {
      sttRef.current?.stopListening();
      setState((prev) => ({
        ...prev,
        status: "IDLE",
        partialTranscript: "",
        rmsDb: 0,
      }));
      resumeWakeWordIfEnabled();
      return;
    }
    if (!cur.hasMicPermission) {
      void requestMicPermission();
      return;
    }
    startDirectListening();
  }, [requestMicPermission, resumeWakeWordIfEnabled, startDirectListening]);

  const submitTextCommand = useCallback(
    (rawText: string) => {
      const command = rawText.trim();
      if (!command) return;
      if (stateRef.current.status === "SPEAKING") {
        ttsRef.current?.stop();
      }
      clearWakeTimer();
      if (
        stateRef.current.status === "WAKE_LISTENING" ||
        stateRef.current.status === "LISTENING"
      ) {
        sttRef.current?.cancelAndDestroy();
      }
      void processOwnerCommand(command);
    },
    [clearWakeTimer, processOwnerCommand]
  );

  const replayTurn = useCallback(
    (turn: ConversationTurn) => {
      if (stateRef.current.status === "SPEAKING") {
        ttsRef.current?.stop();
      }
      const segments = BilingualLanguageHelper.splitIntoSpeechSegments(
        turn.assistantSpokenText
      );
      speakSegments(segments, true);
    },
    [speakSegments]
  );

  const deleteTurn = useCallback((id: number) => {
    setState((prev) => {
      const next = prev.turns.filter((t) => t.id !== id);
      saveConversationTurns(next);
      return { ...prev, turns: next };
    });
  }, []);

  const clearHistory = useCallback(() => {
    saveConversationTurns([]);
    setState((prev) => ({ ...prev, turns: [] }));
  }, []);

  const previewVoiceSettings = useCallback(() => {
    const cur = stateRef.current;
    if (!cur.ttsReady || !ttsRef.current) {
      setState((prev) => ({
        ...prev,
        errorMessage: "Text-to-Speech is not ready in this browser yet.",
      }));
      return;
    }
    const sampleText =
      cur.settings.languagePreference === "ENGLISH_PRIORITY"
        ? "Hello! I am JARVIS, your personal AI assistant. How may I help you today?"
        : cur.settings.languagePreference === "URDU_PRIORITY"
          ? "السلام علیکم! میں جاروس ہوں، آپ کی پرسنل اے آئی اسسٹنٹ۔ بتائیے آج کیا مدد کروں؟"
          : "Hello! I am JARVIS, your personal assistant. جی بالکل، میں آپ کی مدد کے لیے حاضر ہوں۔";

    setState((prev) => ({ ...prev, status: "SPEAKING", errorMessage: null }));
    ttsRef.current.previewVoice({
      sampleText,
      settings: cur.settings,
      englishVoices: cur.availableEnglishVoices,
      urduVoices: cur.availableUrduVoices,
      onStart: () => setState((prev) => ({ ...prev, status: "SPEAKING" })),
      onDone: () => {
        setState((prev) => ({ ...prev, status: "IDLE" }));
        resumeWakeWordIfEnabled();
      },
      onError: (err) => {
        setState((prev) => ({ ...prev, status: "IDLE", errorMessage: err }));
      },
    });
  }, [resumeWakeWordIfEnabled]);

  const updateSettings = useCallback(
    (updater: (prev: VoiceSettings) => VoiceSettings) => {
      setState((prev) => {
        const nextSettings = updater(prev.settings);
        saveVoiceSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
    },
    []
  );

  const setWakeWordEnabled = useCallback(
    async (enabled: boolean) => {
      if (enabled && !stateRef.current.hasMicPermission) {
        const res = await sttRef.current?.requestMicPermission();
        if (!res?.granted) {
          setState((prev) => ({
            ...prev,
            hasMicPermission: false,
            micPermissionDeniedPermanently: Boolean(res?.permanentlyDenied),
          }));
          return;
        }
        setState((prev) => ({ ...prev, hasMicPermission: true }));
      }
      updateSettings((s) => ({ ...s, wakeWordEnabled: enabled }));
      if (enabled) {
        setTimeout(() => startWakeWordLoop(), 150);
      } else {
        clearWakeTimer();
        if (stateRef.current.status === "WAKE_LISTENING") {
          sttRef.current?.cancelAndDestroy();
          setState((prev) => ({ ...prev, status: "IDLE" }));
        }
      }
    },
    [clearWakeTimer, startWakeWordLoop, updateSettings]
  );

  const setVoiceResponseEnabled = useCallback(
    (enabled: boolean) => {
      if (!enabled && stateRef.current.status === "SPEAKING") {
        stopSpeaking();
      }
      updateSettings((s) => ({ ...s, voiceResponseEnabled: enabled }));
    },
    [stopSpeaking, updateSettings]
  );

  const copyText = useCallback(async (text: string) => {
    const ok = await DeviceActionExecutor.copyToClipboard(text);
    setState((prev) => ({
      ...prev,
      statusBannerMessage: ok
        ? "Copied to clipboard"
        : "Could not copy to clipboard",
    }));
  }, []);

  const dismissBanner = useCallback(() => {
    setState((prev) => ({
      ...prev,
      errorMessage: null,
      statusBannerMessage: null,
    }));
  }, []);

  const setActiveTab = useCallback((tab: JarvisTab) => {
    setState((prev) => ({ ...prev, activeTab: tab }));
  }, []);

  const setLanguagePreference = useCallback(
    (pref: LanguagePreference) => {
      updateSettings((s) => ({ ...s, languagePreference: pref }));
    },
    [updateSettings]
  );

  const setEnglishVoice = useCallback(
    (voiceId: string) => {
      updateSettings((s) => ({ ...s, selectedEnglishVoiceId: voiceId }));
    },
    [updateSettings]
  );

  const setUrduVoice = useCallback(
    (voiceId: string) => {
      updateSettings((s) => ({ ...s, selectedUrduVoiceId: voiceId }));
    },
    [updateSettings]
  );

  const setSpeechSpeed = useCallback(
    (speed: number) => {
      updateSettings((s) => ({
        ...s,
        speechSpeed: Math.min(1.5, Math.max(0.6, speed)),
      }));
    },
    [updateSettings]
  );

  const setSpeechPitch = useCallback(
    (pitch: number) => {
      updateSettings((s) => ({
        ...s,
        speechPitch: Math.min(1.35, Math.max(0.75, pitch)),
      }));
    },
    [updateSettings]
  );

  const setVoiceVolume = useCallback(
    (volume: number) => {
      updateSettings((s) => ({
        ...s,
        voiceVolume: Math.min(1, Math.max(0, volume)),
      }));
    },
    [updateSettings]
  );

  return {
    state,
    setActiveTab,
    onMicButtonClicked,
    stopSpeaking,
    submitTextCommand,
    requestMicPermission,
    replayTurn,
    deleteTurn,
    clearHistory,
    previewVoiceSettings,
    setEnglishVoice,
    setUrduVoice,
    setSpeechSpeed,
    setSpeechPitch,
    setVoiceVolume,
    setLanguagePreference,
    setWakeWordEnabled,
    setVoiceResponseEnabled,
    copyText,
    dismissBanner,
  };
}
