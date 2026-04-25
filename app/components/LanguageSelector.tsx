"use client";

import type { Language } from "../api/draft/route";

type Props = {
  value: Language;
  onChange: (lang: Language) => void;
  disabled?: boolean;
};

const LANGUAGES: { value: Language; label: string; native: string; flag: string }[] = [
  { value: "en", label: "English", native: "English", flag: "🇺🇸" },
  { value: "es", label: "Spanish", native: "Español", flag: "🇪🇸" },
  { value: "zh", label: "Chinese", native: "中文", flag: "🇨🇳" },
  { value: "ko", label: "Korean", native: "한국어", flag: "🇰🇷" },
  { value: "vi", label: "Vietnamese", native: "Tiếng Việt", flag: "🇻🇳" },
  { value: "ar", label: "Arabic", native: "العربية", flag: "🇸🇦" },
];

export default function LanguageSelector({ value, onChange, disabled }: Props) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-3">
        Output language
      </label>
      <div className="flex flex-wrap gap-2">
        {LANGUAGES.map((lang) => (
          <button
            key={lang.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(lang.value)}
            className={`chip ${value === lang.value ? "chip-active" : ""}`}
            title={`Generate outputs in ${lang.label} (${lang.native})`}
          >
            <span className="mr-1">{lang.flag}</span>
            {lang.label}
          </button>
        ))}
      </div>
      {value !== "en" && (
        <p className="text-xs text-accent mt-2">
          Your rant can be in any language — all outputs will be generated in{" "}
          {LANGUAGES.find((l) => l.value === value)?.native}.
        </p>
      )}
    </div>
  );
}
