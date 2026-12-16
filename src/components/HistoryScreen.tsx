import React, { useMemo, useState } from "react";
import { History, Trash2 } from "lucide-react";
import {
  ConversationTurn,
  DETECTED_LANGUAGE_BADGE,
  DETECTED_LANGUAGE_ORDER,
  DetectedLanguage,
} from "../types/jarvis";
import { ConversationTurnCard } from "./ConversationTurnCard";

interface HistoryScreenProps {
  turns: ConversationTurn[];
  onReplayTurn: (turn: ConversationTurn) => void;
  onCopyText: (text: string) => void;
  onDeleteTurn: (id: number) => void;
  onClearHistory: () => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  turns,
  onReplayTurn,
  onCopyText,
  onDeleteTurn,
  onClearHistory,
}) => {
  const [selectedFilter, setSelectedFilter] =
    useState<DetectedLanguage | null>(null);

  const filteredTurns = useMemo(() => {
    if (selectedFilter === null) return turns;
    return turns.filter((t) => t.detectedLanguage === selectedFilter);
  }, [turns, selectedFilter]);

  return (
    <div className="flex h-full w-full flex-col items-center bg-[#070B16] px-4">
      <div className="flex h-full w-full max-w-[680px] flex-col">
        {/* Header */}
        <header className="flex items-center justify-between gap-4 py-3">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#F2F6FF]">
              Conversation History
            </h1>
            <p className="font-mono-label text-[11px] tabular-nums text-[#A5B4D4]">
              {turns.length} saved bilingual interactions
            </p>
          </div>

          {turns.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13px] font-semibold text-[#4DE8E0] transition-colors hover:bg-[#131E3A] focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
            >
              <Trash2 className="h-[18px] w-[18px]" />
              Clear
            </button>
          )}
        </header>

        {/* Language Filter Controls */}
        <div className="flex gap-2 overflow-x-auto pb-2.5">
          <button
            type="button"
            onClick={() => setSelectedFilter(null)}
            className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
              selectedFilter === null
                ? "bg-[#4DE8E0] text-[#002423]"
                : "bg-[#131E3A] text-[#F2F6FF] hover:bg-[#1A284B]"
            }`}
          >
            All
          </button>
          {DETECTED_LANGUAGE_ORDER.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setSelectedFilter(lang)}
              className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
                selectedFilter === lang
                  ? "bg-[#4DE8E0] text-[#002423]"
                  : "bg-[#131E3A] text-[#F2F6FF] hover:bg-[#1A284B]"
              }`}
            >
              {DETECTED_LANGUAGE_BADGE[lang]}
            </button>
          ))}
        </div>

        {/* Feed or Empty State */}
        {filteredTurns.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <History className="h-12 w-12 text-[#A5B4D4]" />
            <h2 className="mt-3 text-[16px] font-semibold text-[#F2F6FF]">
              No conversations recorded yet.
            </h2>
            <p className="mt-1 max-w-sm text-[14px] text-[#A5B4D4]">
              Speak or type a command in Urdu, Roman Urdu, or English on the
              Assistant tab.
            </p>
          </div>
        ) : (
          <div className="flex-1 space-y-3 overflow-y-auto pb-4 pr-0.5">
            {filteredTurns.map((turn) => (
              <ConversationTurnCard
                key={turn.id || turn.timestampMillis}
                turn={turn}
                onReplay={onReplayTurn}
                onCopy={onCopyText}
                onDelete={onDeleteTurn}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
