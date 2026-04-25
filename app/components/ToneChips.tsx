"use client";

import type { Tone } from "../api/draft/route";

type Props = {
  value: Tone;
  onChange: (tone: Tone) => void;
  disabled?: boolean;
};

const TONES: { value: Tone; label: string; desc: string }[] = [
  { value: "firm", label: "Firm", desc: "Assertive and direct" },
  { value: "collaborative", label: "Collaborative", desc: "Constructive partnership" },
  { value: "data-driven", label: "Data-driven", desc: "Evidence and analysis" },
  { value: "urgent", label: "Urgent", desc: "Time-sensitive stakes" },
];

export default function ToneChips({ value, onChange, disabled }: Props) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-3">Tone</label>
      <div className="flex flex-wrap gap-2">
        {TONES.map((t) => (
          <button
            key={t.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(t.value)}
            className={`chip ${value === t.value ? "chip-active" : ""}`}
            title={t.desc}
          >
            {t.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-ink/50 mt-2">
        {TONES.find((t) => t.value === value)?.desc}
      </p>
    </div>
  );
}
