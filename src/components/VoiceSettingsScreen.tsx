import React from "react";
import {
  AudioLines,
  CheckCircle2,
  Info,
  Languages,
  Mic,
  Play,
  Square,
  Volume2,
} from "lucide-react";
import { JarvisControllerState } from "../hooks/useJarvisController";
import {
  AUTO_BEST_VOICE_ID,
  LANGUAGE_PREFERENCE_META,
  LANGUAGE_PREFERENCE_ORDER,
  LanguagePreference,
  VoiceProfile,
} from "../types/jarvis";

interface VoiceSettingsScreenProps {
  state: JarvisControllerState;
  onPreviewVoice: () => void;
  onStopSpeaking: () => void;
  onSelectEnglishVoice: (voiceId: string) => void;
  onSelectUrduVoice: (voiceId: string) => void;
  onSpeedChange: (speed: number) => void;
  onPitchChange: (pitch: number) => void;
  onVolumeChange: (volume: number) => void;
  onLanguagePreferenceChange: (pref: LanguagePreference) => void;
  onWakeWordToggle: (enabled: boolean) => void;
  onVoiceResponseToggle: (enabled: boolean) => void;
}

export const VoiceSettingsScreen: React.FC<VoiceSettingsScreenProps> = ({
  state,
  onPreviewVoice,
  onStopSpeaking,
  onSelectEnglishVoice,
  onSelectUrduVoice,
  onSpeedChange,
  onPitchChange,
  onVolumeChange,
  onLanguagePreferenceChange,
  onWakeWordToggle,
  onVoiceResponseToggle,
}) => {
  const { settings } = state;
  const isSpeaking = state.status === "SPEAKING";

  return (
    <div className="flex h-full w-full justify-center overflow-y-auto bg-[#070B16] px-4 py-3">
      <div className="w-full max-w-[680px] space-y-3.5 pb-6">
        <header>
          <h1 className="font-display text-2xl font-semibold text-[#F2F6FF]">
            Voice &amp; Language Studio
          </h1>
          <p className="mt-0.5 text-[14px] text-[#A5B4D4]">
            Customize JARVIS&apos;s female voice, tone, speed, and bilingual
            behavior
          </p>
        </header>

        {/* Female Voice Preview Hero Card */}
        <section className="flex items-center justify-between gap-3 rounded-[20px] border border-[#4DE8E0]/45 bg-[#131E3A] p-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-[16px] font-semibold text-[#4DE8E0]">
              Female Voice Preview
            </h2>
            <p className="mt-0.5 text-[14px] text-[#A5B4D4]">
              {state.ttsReady
                ? "Hear current English & Urdu voice settings live."
                : "Initializing browser speech engine…"}
            </p>
          </div>
          {isSpeaking ? (
            <button
              type="button"
              onClick={onStopSpeaking}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#471822] px-4 py-2 text-[13px] font-semibold text-[#FF7A8A] transition-colors hover:bg-[#471822]/80"
            >
              <Square className="h-4 w-4 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={onPreviewVoice}
              disabled={!state.ttsReady}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#4DE8E0] px-4 py-2 text-[13px] font-semibold text-[#002423] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-current" />
              Preview
            </button>
          )}
        </section>

        {/* Toggles: Voice Response & Wake Word */}
        <section className="space-y-3 rounded-[20px] border border-[#28375E] bg-[#131E3A] p-4">
          <SettingSwitchRow
            icon={<Volume2 className="h-[22px] w-[22px] text-[#4DE8E0]" />}
            title="Voice Response"
            subtitle="Speak replies aloud with JARVIS's female voice"
            checked={settings.voiceResponseEnabled}
            onChange={onVoiceResponseToggle}
          />

          <SettingSwitchRow
            icon={<Mic className="h-[22px] w-[22px] text-[#4DE8E0]" />}
            title='"Hey Jarvis" Wake Word'
            subtitle="Hands-free activation while JARVIS is active on screen"
            checked={settings.wakeWordEnabled}
            onChange={onWakeWordToggle}
          />

          <div className="flex items-start gap-2.5 rounded-[12px] border border-[#28375E] bg-[#0D1529] p-3">
            <Info className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[#F7C57A]" />
            <p className="text-[13px] leading-[19px] text-[#A5B4D4]">
              Wake word &ldquo;Hey Jarvis&rdquo; works actively while JARVIS is
              open on screen. Browsers restrict background always-on microphone
              hotword detection when the tab is inactive.
            </p>
          </div>
        </section>

        {/* Voice Acoustics Sliders */}
        <section className="space-y-3.5 rounded-[20px] border border-[#28375E] bg-[#131E3A] p-4">
          <h2 className="text-[16px] font-semibold text-[#F2F6FF]">
            Voice Acoustics
          </h2>

          <SliderRow
            label="Speech Speed"
            valueText={`${settings.speechSpeed.toFixed(2)}x`}
            value={settings.speechSpeed}
            min={0.6}
            max={1.5}
            step={0.02}
            onChange={onSpeedChange}
          />

          <SliderRow
            label="Voice Pitch (Soft / Feminine)"
            valueText={`${settings.speechPitch.toFixed(2)}x`}
            value={settings.speechPitch}
            min={0.75}
            max={1.35}
            step={0.02}
            onChange={onPitchChange}
          />

          <SliderRow
            label="Voice Volume"
            valueText={`${Math.round(settings.voiceVolume * 100)}%`}
            value={settings.voiceVolume}
            min={0}
            max={1}
            step={0.05}
            onChange={onVolumeChange}
          />
        </section>

        {/* Urdu-English Language Preference */}
        <section className="space-y-2.5 rounded-[20px] border border-[#28375E] bg-[#131E3A] p-4">
          <div className="flex items-center gap-2">
            <Languages className="h-5 w-5 text-[#B8A9FF]" />
            <h2 className="text-[16px] font-semibold text-[#F2F6FF]">
              Urdu-English Language Preference
            </h2>
          </div>

          <div className="space-y-2">
            {LANGUAGE_PREFERENCE_ORDER.map((pref) => {
              const selected = settings.languagePreference === pref;
              return (
                <button
                  key={pref}
                  type="button"
                  onClick={() => onLanguagePreferenceChange(pref)}
                  className={`flex min-h-[46px] w-full items-center justify-between rounded-[12px] border px-3.5 py-2.5 text-left transition-colors ${
                    selected
                      ? "border-[#4DE8E0] bg-[#174A4D] text-[#4DE8E0]"
                      : "border-[#28375E] bg-[#0D1529] text-[#F2F6FF] hover:bg-[#1A284B]"
                  }`}
                >
                  <span className="text-[15px] font-medium">
                    {LANGUAGE_PREFERENCE_META[pref].displayLabel}
                  </span>
                  {selected && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#4DE8E0]" />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* English Female Voice Selector */}
        <VoicePickerSection
          title="English Female Voice"
          subtitle="Used for English commands and English words in mixed sentences"
          voices={state.availableEnglishVoices}
          selectedVoiceId={settings.selectedEnglishVoiceId}
          onSelectVoice={onSelectEnglishVoice}
        />

        {/* Urdu Female Voice Selector */}
        <VoicePickerSection
          title="Urdu Female Voice (اردو)"
          subtitle="Used for Urdu segments; falls back gracefully if no Urdu TTS voice is installed on this browser"
          voices={state.availableUrduVoices}
          selectedVoiceId={settings.selectedUrduVoiceId}
          onSelectVoice={onSelectUrduVoice}
        />
      </div>
    </div>
  );
};

interface SettingSwitchRowProps {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const SettingSwitchRow: React.FC<SettingSwitchRowProps> = ({
  icon,
  title,
  subtitle,
  checked,
  onChange,
}) => (
  <div className="flex items-center justify-between gap-3">
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div className="shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-[16px] font-semibold text-[#F2F6FF]">{title}</p>
        <p className="text-[13px] text-[#A5B4D4]">{subtitle}</p>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
        checked
          ? "border-[#4DE8E0] bg-[#4DE8E0]"
          : "border-[#28375E] bg-[#0D1529]"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 rounded-full transition-transform ${
          checked
            ? "translate-x-6 bg-[#002423]"
            : "translate-x-1 bg-[#A5B4D4]"
        }`}
      />
    </button>
  </div>
);

interface SliderRowProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  valueText,
  value,
  min,
  max,
  step,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-[15px] text-[#F2F6FF]">{label}</span>
      <span className="font-mono-label text-[13px] font-semibold tabular-nums text-[#4DE8E0]">
        {valueText}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="h-2 w-full cursor-pointer appearance-none rounded-full bg-[#28375E] accent-[#4DE8E0]"
    />
  </div>
);

interface VoicePickerSectionProps {
  title: string;
  subtitle: string;
  voices: VoiceProfile[];
  selectedVoiceId: string;
  onSelectVoice: (voiceId: string) => void;
}

const VoicePickerSection: React.FC<VoicePickerSectionProps> = ({
  title,
  subtitle,
  voices,
  selectedVoiceId,
  onSelectVoice,
}) => (
  <section className="space-y-2.5 rounded-[20px] border border-[#28375E] bg-[#131E3A] p-4">
    <div className="flex items-center gap-2">
      <AudioLines className="h-5 w-5 text-[#4DE8E0]" />
      <h2 className="text-[16px] font-semibold text-[#F2F6FF]">{title}</h2>
    </div>
    <p className="text-[13px] text-[#A5B4D4]">{subtitle}</p>

    <div className="space-y-2">
      <VoiceOptionRow
        label="Auto Best Female Voice (Recommended)"
        badge="Smart"
        selected={selectedVoiceId === AUTO_BEST_VOICE_ID}
        onClick={() => onSelectVoice(AUTO_BEST_VOICE_ID)}
      />

      {voices.length === 0 ? (
        <p className="pt-1 text-[13px] text-[#F7C57A]">
          No dedicated browser voices found for this language yet. You can
          install additional voices in your operating system&apos;s speech
          settings.
        </p>
      ) : (
        voices.slice(0, 8).map((profile) => (
          <VoiceOptionRow
            key={profile.id}
            label={profile.displayName}
            badge={profile.isNetworkRequired ? "Cloud" : "Offline"}
            selected={selectedVoiceId === profile.id}
            onClick={() => onSelectVoice(profile.id)}
          />
        ))
      )}
    </div>
  </section>
);

interface VoiceOptionRowProps {
  label: string;
  badge: string;
  selected: boolean;
  onClick: () => void;
}

const VoiceOptionRow: React.FC<VoiceOptionRowProps> = ({
  label,
  badge,
  selected,
  onClick,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex min-h-[46px] w-full items-center justify-between gap-2.5 rounded-[12px] border px-3 py-2 text-left transition-colors ${
      selected
        ? "border-[#4DE8E0] bg-[#174A4D]"
        : "border-[#28375E] bg-[#0D1529] hover:bg-[#1A284B]"
    }`}
  >
    <div className="flex min-w-0 flex-1 items-center gap-2.5">
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? "border-[#4DE8E0]" : "border-[#A5B4D4]"
        }`}
      >
        {selected && <span className="h-2 w-2 rounded-full bg-[#4DE8E0]" />}
      </span>
      <span className="truncate text-[14px] text-[#F2F6FF]">{label}</span>
    </div>
    <span className="font-mono-label shrink-0 text-[11px] font-medium text-[#B8A9FF]">
      {badge}
    </span>
  </button>
);
