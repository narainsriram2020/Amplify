"use client";

import { useMemo } from "react";

type Props = {
  rant: string;
  testimony: string;
};

type DiffToken = {
  text: string;
  type: "unchanged" | "added";
};

function normalizeWord(w: string): string {
  return w.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
}

function computeHighlights(rant: string, testimony: string): DiffToken[] {
  // Build a frequency map of rant words
  const rantWords = rant.split(/\s+/).filter(Boolean);
  const rantFreq = new Map<string, number>();
  for (const w of rantWords) {
    const norm = normalizeWord(w);
    if (norm) rantFreq.set(norm, (rantFreq.get(norm) || 0) + 1);
  }

  // For each testimony word, check if it came from the rant
  const testWords = testimony.split(/\s+/).filter(Boolean);
  const usedFreq = new Map<string, number>();

  return testWords.map((word) => {
    const norm = normalizeWord(word);
    if (!norm) return { text: word, type: "unchanged" as const };

    const rantCount = rantFreq.get(norm) || 0;
    const usedCount = usedFreq.get(norm) || 0;

    // Common English words shouldn't be highlighted as "added"
    const STOP_WORDS = new Set([
      "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for",
      "of", "with", "by", "from", "is", "are", "was", "were", "be", "been",
      "being", "have", "has", "had", "do", "does", "did", "will", "would",
      "could", "should", "may", "might", "shall", "can", "this", "that",
      "these", "those", "i", "my", "me", "we", "our", "you", "your", "it",
      "its", "they", "them", "their", "he", "she", "his", "her", "not", "no",
      "as", "if", "than", "so", "very", "just", "also", "then", "about",
    ]);

    if (STOP_WORDS.has(norm)) {
      return { text: word, type: "unchanged" as const };
    }

    if (usedCount < rantCount) {
      usedFreq.set(norm, usedCount + 1);
      return { text: word, type: "unchanged" as const };
    }

    return { text: word, type: "added" as const };
  });
}

export default function BeforeAfter({ rant, testimony }: Props) {
  const highlights = useMemo(() => computeHighlights(rant, testimony), [rant, testimony]);

  const addedCount = highlights.filter((t) => t.type === "added").length;
  const totalCount = highlights.length;
  const formalPct = totalCount > 0 ? Math.round((addedCount / totalCount) * 100) : 0;

  return (
    <div className="before-after-container fade-in">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-ink/70">
          Transformation
        </h3>
        <span className="text-xs text-ink/45">
          {formalPct}% formal language added
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Original rant */}
        <div className="before-panel">
          <div className="text-xs uppercase tracking-wider text-ink/40 mb-2 font-semibold">
            Your rant
          </div>
          <div className="text-sm text-ink/60 leading-relaxed whitespace-pre-wrap">
            {rant}
          </div>
        </div>

        {/* Transformed testimony */}
        <div className="after-panel">
          <div className="text-xs uppercase tracking-wider text-ink/40 mb-2 font-semibold">
            Formal testimony
          </div>
          <div className="text-sm text-ink leading-relaxed">
            {highlights.map((token, i) => (
              <span
                key={i}
                className={token.type === "added" ? "diff-added" : ""}
              >
                {token.text}{" "}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-3 pt-3 border-t border-ink/10">
        <span className="flex items-center gap-1.5 text-xs text-ink/45">
          <span className="w-3 h-3 rounded-sm bg-[#2D6A4F]/15 border border-[#2D6A4F]/30" />
          Formal language added by AI
        </span>
        <span className="flex items-center gap-1.5 text-xs text-ink/45">
          <span className="w-3 h-3 rounded-sm bg-transparent border border-ink/15" />
          Preserved from your rant
        </span>
      </div>
    </div>
  );
}
