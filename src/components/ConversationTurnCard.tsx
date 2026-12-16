import React from "react";
import {
  BatteryCharging,
  Copy,
  ExternalLink,
  Mail,
  Phone,
  Sun,
  SunMedium,
  Trash2,
  Volume2,
} from "lucide-react";
import {
  ConversationTurn,
  DETECTED_LANGUAGE_BADGE,
  DeviceActionCard,
} from "../types/jarvis";
import { BilingualLanguageHelper } from "../utils/bilingualHelper";
import { DeviceActionExecutor } from "../services/deviceActionExecutor";

interface ConversationTurnCardProps {
  turn: ConversationTurn;
  onReplay: (turn: ConversationTurn) => void;
  onCopy: (text: string) => void;
  onDelete?: (id: number) => void;
}

export const ConversationTurnCard: React.FC<ConversationTurnCardProps> = ({
  turn,
  onReplay,
  onCopy,
  onDelete,
}) => {
  const usesUrduFont =
    turn.detectedLanguage === "URDU" ||
    turn.detectedLanguage === "MIXED_URDU_ENGLISH" ||
    BilingualLanguageHelper.hasUrduScript(turn.assistantDisplayText);

  const userHasUrdu = BilingualLanguageHelper.hasUrduScript(turn.userText);

  return (
    <article
      className={`w-full rounded-[20px] border p-3.5 transition-colors ${
        turn.isError
          ? "border-[#FF7A8A]/40 bg-[#471822]/55"
          : "border-[#28375E] bg-[#131E3A]"
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-mono-label text-[11px] font-medium tracking-wide text-[#4DE8E0]">
          {DETECTED_LANGUAGE_BADGE[turn.detectedLanguage]}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onReplay(turn)}
            aria-label="Replay voice response"
            title="Replay voice response"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#4DE8E0] transition-colors hover:bg-[#1A284B] focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
          >
            <Volume2 className="h-[18px] w-[18px]" />
          </button>
          <button
            type="button"
            onClick={() => onCopy(turn.assistantDisplayText)}
            aria-label="Copy response"
            title="Copy response"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#A5B4D4] transition-colors hover:bg-[#1A284B] hover:text-[#F2F6FF] focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
          >
            <Copy className="h-[18px] w-[18px]" />
          </button>
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(turn.id)}
              aria-label="Delete conversation turn"
              title="Delete"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#A5B4D4] transition-colors hover:bg-[#471822]/70 hover:text-[#FF7A8A] focus-visible:outline-2 focus-visible:outline-[#4DE8E0]"
            >
              <Trash2 className="h-[17px] w-[17px]" />
            </button>
          )}
        </div>
      </div>

      <p
        dir="auto"
        className={`text-[16px] font-semibold leading-[22px] text-[#F2F6FF] ${
          userHasUrdu ? "font-urdu" : ""
        }`}
      >
        {turn.userText}
      </p>

      <p
        dir="auto"
        className={`mt-2 whitespace-pre-wrap text-[15px] leading-[24px] ${
          usesUrduFont ? "font-urdu text-[16px] leading-[28px]" : ""
        } ${turn.isError ? "text-[#FF7A8A]" : "text-[#F2F6FF]/92"}`}
      >
        {turn.assistantDisplayText}
      </p>

      {turn.actionCard && (
        <div className="mt-2.5">
          <DeviceActionCardView card={turn.actionCard} onCopy={onCopy} />
        </div>
      )}
    </article>
  );
};

interface DeviceActionCardViewProps {
  card: DeviceActionCard;
  onCopy: (text: string) => void;
}

const DeviceActionCardView: React.FC<DeviceActionCardViewProps> = ({
  card,
  onCopy,
}) => {
  return (
    <div className="w-full rounded-[12px] border border-[#4DE8E0]/35 bg-[#0D1529] p-3">
      {card.kind === "BatteryInfo" && (
        <div className="flex items-center gap-2.5">
          <BatteryCharging className="h-5 w-5 shrink-0 text-[#5CE0A8]" />
          <span className="text-[13px] font-semibold tabular-nums text-[#F2F6FF]">
            Battery: {card.percentage}% ·{" "}
            {card.isCharging ? "Charging" : "On battery"}
          </span>
        </div>
      )}

      {card.kind === "AppLaunch" && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ExternalLink
              className={`h-5 w-5 shrink-0 ${
                card.launched ? "text-[#4DE8E0]" : "text-[#F7C57A]"
              }`}
            />
            <span className="text-[13px] font-semibold text-[#F2F6FF]">
              {card.detail}
            </span>
          </div>
          {card.launchUrl && (
            <a
              href={card.launchUrl}
              target={card.launchUrl.startsWith("http") ? "_blank" : undefined}
              rel={
                card.launchUrl.startsWith("http")
                  ? "noopener noreferrer"
                  : undefined
              }
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#174A4D] px-3 py-1.5 text-xs font-semibold text-[#4DE8E0] transition-colors hover:bg-[#174A4D]/80 whitespace-nowrap"
            >
              Open {card.appName}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {card.kind === "ContactCall" && (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Phone className="h-5 w-5 shrink-0 text-[#4DE8E0]" />
            <span className="text-[13px] font-semibold text-[#F2F6FF]">
              {card.phoneNumber
                ? `Dialing ${card.contactName} (${card.phoneNumber})`
                : `Prepared dialer for ${card.contactName}`}
            </span>
          </div>
          {card.dialUrl && (
            <a
              href={card.dialUrl}
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#174A4D] px-3 py-1.5 text-xs font-semibold text-[#4DE8E0] transition-colors hover:bg-[#174A4D]/80 whitespace-nowrap"
            >
              Call
              <Phone className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {card.kind === "BrightnessAdjusted" && (
        <div className="flex items-center gap-2.5">
          <SunMedium className="h-5 w-5 shrink-0 text-[#F7C57A]" />
          <span className="text-[13px] font-semibold tabular-nums text-[#F2F6FF]">
            Brightness set to {card.percent}% (App Window)
          </span>
        </div>
      )}

      {card.kind === "WeatherReport" && (
        <div className="flex items-center gap-2.5">
          <Sun className="h-5 w-5 shrink-0 text-[#F7C57A]" />
          <span className="text-[13px] font-semibold tabular-nums text-[#F2F6FF]">
            {card.city}: {Math.round(card.temperatureCelsius)}°C ·{" "}
            {card.condition} · {Math.round(card.windKmh)} km/h
          </span>
        </div>
      )}

      {card.kind === "EmailDraft" && (
        <div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0 text-[#B8A9FF]" />
            <h4 className="text-[15px] font-semibold text-[#B8A9FF]">
              {card.subject}
            </h4>
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-[20px] text-[#F2F6FF]">
            {card.body}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(card.body)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#28375E] px-4 py-2 text-[13px] font-semibold text-[#F2F6FF] transition-colors hover:bg-[#1A284B]"
            >
              <Copy className="h-4 w-4" />
              Copy Draft
            </button>
            <a
              href={DeviceActionExecutor.buildMailtoHref(
                card.recipient,
                card.subject,
                card.body
              )}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2B2452] px-4 py-2 text-[13px] font-semibold text-[#B8A9FF] transition-colors hover:bg-[#2B2452]/80"
            >
              <Mail className="h-4 w-4" />
              Open Email App
            </a>
          </div>
        </div>
      )}
    </div>
  );
};
