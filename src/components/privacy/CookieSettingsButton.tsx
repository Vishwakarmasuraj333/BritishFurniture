"use client";

import { useCookieConsent } from "@/components/providers/CookieConsentProvider";

interface CookieSettingsButtonProps {
  className?: string;
  label?: string;
}

export function CookieSettingsButton({
  className = "hover:text-burgundy transition-colors text-left cursor-pointer",
  label = "Cookie Settings",
}: CookieSettingsButtonProps) {
  const { openPreferences } = useCookieConsent();

  return (
    <button
      type="button"
      onClick={openPreferences}
      className={className}
    >
      {label}
    </button>
  );
}
