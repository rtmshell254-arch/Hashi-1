import React from "react";
import { AudioLines, History, SlidersHorizontal } from "lucide-react";
import { useJarvisController } from "./hooks/useJarvisController";
import { JarvisTab } from "./types/jarvis";
import { AssistantScreen } from "./components/AssistantScreen";
import { HistoryScreen } from "./components/HistoryScreen";
import { VoiceSettingsScreen } from "./components/VoiceSettingsScreen";

interface NavItem {
  id: JarvisTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: "assistant", label: "Assistant", icon: AudioLines },
  { id: "history", label: "History", icon: History },
  { id: "voice_settings", label: "Voice", icon: SlidersHorizontal },
];

export function App() {
  const controller = useJarvisController();
  const { state } = controller;

  return (
    <div
      className="flex h-dvh w-screen overflow-hidden bg-[#070B16] text-[#F2F6FF] transition-[filter] duration-300"
      style={{ filter: `brightness(${state.windowBrightness})` }}
    >
      {/* Left Navigation Rail for >= 600px (tablet / desktop) */}
      <aside className="hidden w-20 shrink-0 flex-col items-center gap-3 border-r border-[#28375E]/60 bg-[#0D1529] py-5 sm:flex">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const selected = state.activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => controller.setActiveTab(item.id)}
              className={`flex min-h-[56px] w-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 transition-colors focus-visible:outline-2 focus-visible:outline-[#4DE8E0] ${
                selected
                  ? "bg-[#174A4D] text-[#4DE8E0]"
                  : "text-[#A5B4D4] hover:bg-[#131E3A] hover:text-[#F2F6FF]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[11px] font-medium whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </aside>

      {/* Main Viewport */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <main className="min-h-0 flex-1 overflow-hidden">
          {state.activeTab === "assistant" && (
            <AssistantScreen
              state={state}
              onMicClick={controller.onMicButtonClicked}
              onStopSpeaking={controller.stopSpeaking}
              onSubmitCommand={controller.submitTextCommand}
              onRequestMicPermission={controller.requestMicPermission}
              onOpenSettings={() => controller.setActiveTab("voice_settings")}
              onReplayTurn={controller.replayTurn}
              onCopyText={controller.copyText}
              onDismissBanner={controller.dismissBanner}
            />
          )}

          {state.activeTab === "history" && (
            <HistoryScreen
              turns={state.turns}
              onReplayTurn={controller.replayTurn}
              onCopyText={controller.copyText}
              onDeleteTurn={controller.deleteTurn}
              onClearHistory={controller.clearHistory}
            />
          )}

          {state.activeTab === "voice_settings" && (
            <VoiceSettingsScreen
              state={state}
              onPreviewVoice={controller.previewVoiceSettings}
              onStopSpeaking={controller.stopSpeaking}
              onSelectEnglishVoice={controller.setEnglishVoice}
              onSelectUrduVoice={controller.setUrduVoice}
              onSpeedChange={controller.setSpeechSpeed}
              onPitchChange={controller.setSpeechPitch}
              onVolumeChange={controller.setVoiceVolume}
              onLanguagePreferenceChange={controller.setLanguagePreference}
              onWakeWordToggle={controller.setWakeWordEnabled}
              onVoiceResponseToggle={controller.setVoiceResponseEnabled}
            />
          )}
        </main>

        {/* Bottom Navigation Bar for < 600px (mobile) */}
        <nav className="grid h-16 shrink-0 grid-cols-3 items-center border-t border-[#28375E]/60 bg-[#0D1529] sm:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const selected = state.activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => controller.setActiveTab(item.id)}
                className={`flex h-full flex-col items-center justify-center gap-1 transition-colors focus-visible:outline-2 focus-visible:outline-[#4DE8E0] ${
                  selected ? "text-[#4DE8E0]" : "text-[#A5B4D4]"
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    selected ? "bg-[#174A4D]" : ""
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="text-[11px] font-medium whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default App;
