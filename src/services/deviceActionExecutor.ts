import { DeviceActionCard } from "../types/jarvis";

const KNOWN_WEB_APPS: Record<string, { label: string; url: string }> = {
  whatsapp: { label: "WhatsApp", url: "https://web.whatsapp.com" },
  youtube: { label: "YouTube", url: "https://www.youtube.com" },
  chrome: { label: "Google", url: "https://www.google.com" },
  gmail: { label: "Gmail", url: "https://mail.google.com" },
  maps: { label: "Google Maps", url: "https://maps.google.com" },
  "google maps": { label: "Google Maps", url: "https://maps.google.com" },
  spotify: { label: "Spotify", url: "https://open.spotify.com" },
  instagram: { label: "Instagram", url: "https://www.instagram.com" },
};

interface BatteryManagerLike {
  level: number;
  charging: boolean;
}

export const DeviceActionExecutor = {
  isOnline(): boolean {
    return typeof navigator !== "undefined" ? navigator.onLine : true;
  },

  async getBatteryInfo(): Promise<
    Extract<DeviceActionCard, { kind: "BatteryInfo" }>
  > {
    try {
      const nav = navigator as unknown as {
        getBattery?: () => Promise<BatteryManagerLike>;
      };
      if (typeof nav.getBattery === "function") {
        const battery = await nav.getBattery();
        return {
          kind: "BatteryInfo",
          percentage: Math.round(
            Math.min(100, Math.max(0, battery.level * 100))
          ),
          isCharging: Boolean(battery.charging),
        };
      }
    } catch {
      // Fallback below
    }
    return {
      kind: "BatteryInfo",
      percentage: 100,
      isCharging: true,
    };
  },

  computeBrightness(
    targetInstruction: string,
    currentPercent: number
  ): { percent: number; systemWide: boolean } {
    const lower = targetInstruction.toLowerCase();
    const numericMatch = /\d{1,3}/.exec(lower);
    let newPercent: number;
    if (numericMatch) {
      newPercent = Math.min(100, Math.max(10, parseInt(numericMatch[0], 10)));
    } else if (lower.includes("max") || lower.includes("full")) {
      newPercent = 100;
    } else if (
      lower.includes("min") ||
      lower.includes("low") ||
      lower.includes("down") ||
      lower.includes("kam") ||
      lower.includes("decrease")
    ) {
      newPercent = Math.max(15, currentPercent - 25);
    } else {
      newPercent = Math.min(100, currentPercent + 25);
    }
    return { percent: newPercent, systemWide: false };
  },

  prepareAppLaunch(
    appNameInput: string
  ): Extract<DeviceActionCard, { kind: "AppLaunch" }> {
    const cleanName = appNameInput.trim();
    const lower = cleanName.toLowerCase();

    if (lower.includes("setting")) {
      return {
        kind: "AppLaunch",
        appName: "Settings",
        launched: true,
        detail: "Opened Voice & Language Studio",
      };
    }

    if (lower.includes("phone") || lower.includes("dialer")) {
      return {
        kind: "AppLaunch",
        appName: "Phone",
        launched: true,
        detail: "Prepared Phone Dialer link",
        launchUrl: "tel:",
      };
    }

    const match = Object.entries(KNOWN_WEB_APPS).find(([key]) =>
      lower.includes(key)
    );
    if (match) {
      return {
        kind: "AppLaunch",
        appName: match[1].label,
        launched: true,
        detail: `Ready to open ${match[1].label}`,
        launchUrl: match[1].url,
      };
    }

    return {
      kind: "AppLaunch",
      appName: cleanName || "App",
      launched: false,
      detail: `${cleanName || "This app"} is not directly launchable from the web browser.`,
    };
  },

  prepareCallToContact(
    contactOrNumber: string
  ): Extract<DeviceActionCard, { kind: "ContactCall" }> {
    const target = contactOrNumber.trim();
    const digitsOnly = target.replace(/[^0-9+]/g, "");
    const hasLetters = /[A-Za-z]/.test(target);
    if (digitsOnly.length >= 3 && !hasLetters) {
      return {
        kind: "ContactCall",
        contactName: target,
        phoneNumber: digitsOnly,
        launchedDialer: true,
        dialUrl: `tel:${digitsOnly}`,
      };
    }
    return {
      kind: "ContactCall",
      contactName: target || "Contact",
      phoneNumber: null,
      launchedDialer: true,
      dialUrl: "tel:",
    };
  },

  async getLiveWeather(
    cityQuery: string
  ): Promise<Extract<DeviceActionCard, { kind: "WeatherReport" }> | null> {
    try {
      const resp = await fetch(
        `/api/weather?city=${encodeURIComponent(cityQuery.trim())}`
      );
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        city: string;
        temperatureCelsius: number;
        condition: string;
        windKmh: number;
      };
      return {
        kind: "WeatherReport",
        city: data.city,
        temperatureCelsius: data.temperatureCelsius,
        condition: data.condition,
        windKmh: data.windKmh,
      };
    } catch {
      return null;
    }
  },

  buildMailtoHref(recipient: string, subject: string, body: string): string {
    const to = recipient.includes("@") ? encodeURIComponent(recipient) : "";
    const params = new URLSearchParams();
    if (subject) params.set("subject", subject);
    if (body) params.set("body", body);
    return `mailto:${to}?${params.toString()}`;
  },

  async copyToClipboard(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  },
};
