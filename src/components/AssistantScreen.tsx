import React, { useState } from "react";
import {
  AudioLines,
  Mic,
  MicOff,
  Send,
  SlidersHorizontal,
  Square,
  WifiOff,
  X,
} from "lucide-react";
import { JarvisControllerState } from "../hooks/useJarvisController";
import {
  AssistantStatus,
  ConversationTurn,
  LANGUAGE_PREFERENCE_META,
} from "../types/jarvis";
import { ConversationTurnCard } from "./ConversationTurnCard";

interface AssistantScreenProps {
  state: JarvisControllerState;
  onMicClick: () => void;
  onStopSpeaking: () => void;
  onSubmitCommand: (command: string) => void;
  onRequestMicPermission: () => void;
  onOpenSettings: () => void;
  onReplayTurn: (turn: ConversationTurn) => void;
  onCopyText: (text: string) => void;
  onDismissBanner: () => void;
}

const QUICK_SUGGESTIONS = [
  "WhatsApp open karo",
  "Battery percentage batao",
  "Aaj ka weather batao",
  "Increase brightness",
  "Professional email likh do",
];

function getStatusText(status: AssistantStatus): string {
  switch (status) {
    case "IDLE":
      return "Ready to assist";
    case "WAKE_LISTENING":
      return 'Listening for "Hey Jarvis"…';
    case "LISTENING":
      return "Listening… speak in Urdu or English";
    case "THINKING":
      return "JARVIS is thinking…";
    case "SPEAKING":
      return "Speaking…";
  }
}

function getRingHex(status: AssistantStatus): string {
  switch (status) {
    case "LISTENING":
      return "#4DE8E0";
    case "THINKING":
      return "#F7C57A";
    case "SPEAKING":
      return "#B8A9FF";
    case "WAKE_LISTENING":
      return "rgba(77, 232, 224, 0.65)";
    case "IDLE":
      return "rgba(77, 232, 224, 0.45)";
  }
}

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  state,
  onMicClick,
  onStopSpeaking,
  onSubmitCommand,
  onRequestMicPermission,
  onOpenSettings,
  onReplayTurn,
  onCopyText,
  onDismissBanner,
}) => {
  const [inputText, setInputText] = useState("");
  const [avatarBroken, setAvatarBroken] = useState(false);

  const ringColor = getRingHex(state.status);
  const statusText = getStatusText(state.status);
  const audioBoost =
    state.status === "LISTENING" ? 1 + Math.min(0.18, (state.rmsDb / 12) * 0.18) : 1;

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setInputText("");
    onSubmitCommand(trimmed);
  };

  return (
    <div className="flex h-full w-full flex-col items-center bg-gradient-to-b from-[#070B16] via-[#0D1529] to-[#070B16] px-4">
      <div className="flex h-full w-full max-w-[680px] flex-col">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-4 pt-3 pb-1">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-[#F2F6FF]">
                JARVIS
              </h1>
              <span className="font-mono-label text-[11px] font-medium text-[#4DE8E0]">
                · {LANGUAGE_PREFERENCE_META[state.settings.languagePreference].shortLabel}
              </span>
              {state.settings.wakeWordEnabled && (
                <span className="font-mono-label text-[11px] font-medium text-[#B8A9FF]">
                  · Hey Jarvis ON
                </span>
              )}
            </div>
            <p className="font-mono-label text-[11px] text-[#A5B4D4]">
              Female Bilingual AI · Urdu &amp; English
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Voice Settings"
            title="Voice Settings"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#F2F6FF] transition-colors hover:bg-[#131E3A] focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
          >
            <SlidersHorizontal className="h-5 w-5" />
          </button>
        </header>

        {/* Holographic Voice Orb Stage */}
        <section className="flex flex-col items-center py-2">
          <div className="relative flex h-32 w-32 items-center justify-center">
            {/* Outer acoustic ring */}
            <div
              className="animate-jarvis-pulse pointer-events-none absolute inset-1 rounded-full border-2 transition-transform duration-150"
              style={{
                borderColor: ringColor,
                opacity: 0.25,
                transform: `scale(${audioBoost})`,
              }}
            />
            {/* Middle harmonic ring */}
            <div
              className="pointer-events-none absolute inset-3 rounded-full border-[2.5px] transition-transform duration-150"
              style={{
                borderColor: ringColor,
                opacity: 0.5,
                transform: `scale(${
                  state.status === "SPEAKING" ? 1.04 : audioBoost * 0.98
                })`,
              }}
            />

            {/* Orbiting node for Thinking / Speaking */}
            {(state.status === "THINKING" || state.status === "SPEAKING") && (
              <div className="animate-jarvis-spin pointer-events-none absolute inset-1">
                <span
                  className="absolute top-0 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{ backgroundColor: ringColor }}
                />
              </div>
            )}

            {/* Holographic Avatar Orb Button */}
            <button
              type="button"
              onClick={onMicClick}
              aria-label="Activate JARVIS voice microphone"
              className="group relative flex h-[84px] w-[84px] items-center justify-center overflow-hidden rounded-full border border-[#4DE8E0]/40 bg-[#131E3A] shadow-lg transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
            >
              {!avatarBroken ? (
                <img
                  src="/assets/images/jarvis_avatar.jpg"
                  alt="JARVIS Holographic Avatar"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarBroken(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-[#174A4D] via-[#131E3A] to-[#2B2452]" />
              )}
              <span
                className={`absolute inset-0 flex items-center justify-center transition-colors ${
                  state.status === "LISTENING"
                    ? "bg-black/15"
                    : "bg-black/30 group-hover:bg-black/20"
                }`}
              >
                {state.status === "LISTENING" ? (
                  <AudioLines className="h-8 w-8 text-white drop-shadow" />
                ) : (
                  <Mic className="h-8 w-8 text-white drop-shadow" />
                )}
              </span>
            </button>
          </div>

          {/* Status Indicator + Stop Speaking */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            <span
              className="inline-flex items-center gap-2 rounded-full border bg-[#131E3A] px-3.5 py-1.5 text-[13px] font-semibold"
              style={{
                borderColor: ringColor,
                color:
                  state.status === "THINKING"
                    ? "#F7C57A"
                    : state.status === "SPEAKING"
                      ? "#B8A9FF"
                      : "#4DE8E0",
              }}
            >
              {statusText}
            </span>

            {state.status === "SPEAKING" && (
              <button
                type="button"
                onClick={onStopSpeaking}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#471822] px-3.5 py-1.5 text-[13px] font-semibold text-[#FF7A8A] transition-colors hover:bg-[#471822]/80 focus-visible:outline-2 focus-visible:outline-[#FF7A8A]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop Speaking
              </button>
            )}
          </div>

          {state.partialTranscript && (
            <p
              dir="auto"
              className="mt-1.5 max-w-md truncate px-4 text-center text-[14px] text-[#4DE8E0]"
            >
              &ldquo;{state.partialTranscript}&rdquo;
            </p>
          )}
        </section>

        {/* Scrollable Bilingual Feed, Quick Suggestions & Inline Banners */}
        <div className="flex-1 space-y-2.5 overflow-y-auto py-1 pr-0.5">
          {/* Quick Bilingual Chips */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {QUICK_SUGGESTIONS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onSubmitCommand(prompt)}
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-full border border-[#28375E] bg-[#131E3A] px-4 text-[13px] font-semibold text-[#F2F6FF] transition-colors hover:border-[#4DE8E0]/60 hover:bg-[#1A284B] focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Offline Banner */}
          {!state.isOnline && (
            <div className="flex items-center gap-3 rounded-xl bg-[#433214] px-3.5 py-2.5 text-[#F7C57A]">
              <WifiOff className="h-5 w-5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold">Offline Mode</p>
                <p className="text-[13px] opacity-90">
                  No internet connection. Local device commands still work;
                  cloud AI responses require connectivity.
                </p>
              </div>
            </div>
          )}

          {/* Mic Permission Banner */}
          {!state.hasMicPermission && state.speechRecognizerAvailable && (
            <div className="flex items-center justify-between gap-3 rounded-[16px] bg-[#2B2452] p-3 text-[#B8A9FF]">
              <div className="flex items-start gap-2.5">
                <MicOff className="mt-0.5 h-5 w-5 shrink-0" />
                <div>
                  <p className="text-[15px] font-semibold">
                    Microphone Access Needed
                  </p>
                  <p className="text-[13px] opacity-85">
                    {state.micPermissionDeniedPermanently
                      ? "Microphone permission was denied. Enable it in browser site settings, or type commands below."
                      : "Allow microphone permission for voice commands, or type your Urdu, Roman Urdu, or English request below."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRequestMicPermission}
                className="min-h-[44px] shrink-0 whitespace-nowrap rounded-xl bg-[#4DE8E0] px-4 py-2 text-[13px] font-semibold text-[#002423] transition-opacity hover:opacity-90"
              >
                Allow Mic
              </button>
            </div>
          )}

          {/* Error Banner */}
          {state.errorMessage && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl bg-[#471822] px-3.5 py-2.5 text-[#FF7A8A]"
            >
              <div className="flex items-center gap-2.5">
                <MicOff className="h-5 w-5 shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold">Notice</p>
                  <p className="text-[13px] opacity-90">{state.errorMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onDismissBanner}
                aria-label="Dismiss notice"
                className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg hover:bg-black/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Status Banner */}
          {state.statusBannerMessage && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#174A4D] px-3.5 py-2.5 text-[#4DE8E0]">
              <div className="flex items-center gap-2.5">
                <AudioLines className="h-5 w-5 shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold">JARVIS</p>
                  <p className="text-[13px] opacity-90">
                    {state.statusBannerMessage}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onDismissBanner}
                aria-label="Dismiss notice"
                className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-lg hover:bg-black/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Empty Greeting or Recent Conversation Feed */}
          {state.turns.length === 0 ? (
            <div className="my-2 rounded-[20px] border border-[#28375E] bg-[#131E3A] p-5 text-center">
              <h2 className="font-display text-[20px] font-medium text-[#4DE8E0]">
                Assalam-o-Alaikum! I&apos;m JARVIS
              </h2>
              <p className="mt-2 text-[14px] leading-[20px] text-[#A5B4D4]">
                Speak naturally in Urdu, Roman Urdu, English, or mix both. Tap
                the luminous orb or type a command below.
              </p>
              <p
                dir="auto"
                className="font-urdu mt-3 text-[15px] leading-[26px] text-[#B8A9FF]"
              >
                «جاریوس، میرا واٹس ایپ کھولو» · «What&apos;s my battery
                percentage?»
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 pb-1">
              {state.turns.slice(0, 15).map((turn) => (
                <ConversationTurnCard
                  key={turn.id || turn.timestampMillis}
                  turn={turn}
                  onReplay={onReplayTurn}
                  onCopy={onCopyText}
                />
              ))}
            </div>
          )}
        </div>

        {/* Pinned Bottom Command Composer Bar */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 pt-2 pb-3"
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Ask JARVIS in Urdu, Roman Urdu, or English…"
            aria-label="Command input"
            className="h-12 min-w-0 flex-1 rounded-full border border-[#28375E] bg-[#131E3A] px-5 text-[15px] text-[#F2F6FF] placeholder-[#A5B4D4]/75 transition-colors focus:border-[#4DE8E0] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            aria-label="Send command"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#4DE8E0] text-[#002423] transition-colors hover:bg-[#4DE8E0]/90 disabled:bg-[#131E3A] disabled:text-[#A5B4D4]/50 focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      </div>
    </div>
  );
};
