"use client";

import { useState, useCallback, useId } from "react";
import type { DraftResponse } from "../api/draft/route";

type Props = {
  draft: DraftResponse;
  language: string;
  onPodiumMode: () => void;
  onPracticeMode: () => void;
  onRegenerate: () => void;
  regenerating: boolean;
};

type TabKey =
  | "testimony"
  | "speech"
  | "email"
  | "letter"
  | "petition"
  | "social"
  | "actionPlan"
  | "qaPrep";

type WordTarget = {
  min: number;
  max: number;
  unit: "words" | "chars";
};

const WORD_TARGETS: Partial<Record<TabKey, WordTarget>> = {
  speech: { min: 145, max: 170, unit: "words" },
  email: { min: 100, max: 200, unit: "words" },
  letter: { min: 150, max: 250, unit: "words" },
  petition: { min: 50, max: 75, unit: "words" },
  social: { min: 1, max: 240, unit: "chars" },
};

const TABS: { key: TabKey; icon: string; label: string }[] = [
  { key: "testimony", icon: "📜", label: "Testimony" },
  { key: "speech", icon: "🎤", label: "Speech" },
  { key: "email", icon: "📧", label: "Email" },
  { key: "letter", icon: "📰", label: "Letter" },
  { key: "petition", icon: "✍️", label: "Petition" },
  { key: "social", icon: "💬", label: "Social" },
  { key: "actionPlan", icon: "✅", label: "Action Plan" },
  { key: "qaPrep", icon: "🎯", label: "Q&A Prep" },
];

function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

function downloadTxt(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/plain" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function showToast(msg: string, type: "success" | "info" = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

function buildMailto(to: string, subject: string, body: string): string {
  // Clean the addressee to a generic "to" if it's a title
  const params = new URLSearchParams();
  params.set("subject", subject);
  params.set("body", body);
  // mailto with no "to" — user fills in the recipient
  return `mailto:?${params.toString()}`;
}

function buildTweetIntent(text: string): string {
  return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

function WordCountMeter({ text, target }: { text: string; target: WordTarget }) {
  const count = target.unit === "words" ? wordCount(text) : text.length;
  const pct = Math.min(100, (count / target.max) * 100);
  const status =
    count > target.max ? "over" : count < target.min ? "under" : "good";

  return (
    <div className="flex items-center gap-3 mt-3">
      <div className="meter-track flex-1 max-w-[200px]">
        <div
          className={`meter-fill meter-fill-${status}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-ink/50">
        {count}/{target.max} {target.unit}
        {status === "good" && <span className="text-[#2D6A4F] ml-1">✓</span>}
        {status === "over" && <span className="text-red-500 ml-1">over</span>}
      </span>
    </div>
  );
}

export default function Output({ draft, language, onPodiumMode, onPracticeMode, onRegenerate, regenerating }: Props) {
  const [activeTab, setActiveTab] = useState<TabKey>("testimony");
  const id = useId();

  const copyText = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard`);
    } catch {
      showToast("Copy failed — check browser permissions", "info");
    }
  }, []);

  function getAllContent(): string {
    const divider = "\n" + "═".repeat(60) + "\n\n";

    return [
      `GHOST WRITER — CIVIC ADVOCACY PACKAGE`,
      `Re: ${draft.subject}`,
      `To: ${draft.addressee}`,
      `Generated: ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`,
      `Language: ${language.toUpperCase()}`,
      divider,
      `📜 FORMAL TESTIMONY`,
      `${"─".repeat(40)}`,
      draft.testimony,
      divider,
      `🎤 PODIUM SPEECH (${draft.speechWordCount} words, ~60 sec)`,
      `${"─".repeat(40)}`,
      draft.speech,
      divider,
      `📧 EMAIL`,
      `${"─".repeat(40)}`,
      `Subject: ${draft.email.subject}\n`,
      draft.email.body,
      divider,
      `📰 LETTER TO THE EDITOR`,
      `${"─".repeat(40)}`,
      `${draft.letterToEditor.headline}\n`,
      draft.letterToEditor.body,
      divider,
      `✍️ PETITION STATEMENT`,
      `${"─".repeat(40)}`,
      draft.petitionStatement,
      divider,
      `💬 SOCIAL POST (${draft.socialPost.length}/240 chars)`,
      `${"─".repeat(40)}`,
      draft.socialPost,
      divider,
      `✅ ACTION PLAN`,
      `${"─".repeat(40)}`,
      ...draft.actionPlan.map(
        (a, i) => `${i + 1}. ${a.step} [${a.timeframe}]\n   ${a.detail}`
      ),
      divider,
      `🎯 Q&A PREP`,
      `${"─".repeat(40)}`,
      ...draft.qaPrep.map(
        (q, i) => `Q${i + 1}: ${q.question}\nA: ${q.response}`
      ),
      `\n${"═".repeat(60)}`,
      `Generated by Ghost Writer — always review before submitting.`,
    ].join("\n");
  }

  function getTabContent(): { text: string; filename: string; label: string } {
    const slug = slugify(draft.subject);
    switch (activeTab) {
      case "testimony":
        return { text: draft.testimony, filename: `testimony-${slug}.txt`, label: "Testimony" };
      case "speech":
        return { text: draft.speech, filename: `speech-${slug}.txt`, label: "Speech" };
      case "email":
        return {
          text: `Subject: ${draft.email.subject}\n\n${draft.email.body}`,
          filename: `email-${slug}.txt`,
          label: "Email",
        };
      case "letter":
        return {
          text: `${draft.letterToEditor.headline}\n\n${draft.letterToEditor.body}`,
          filename: `letter-${slug}.txt`,
          label: "Letter",
        };
      case "petition":
        return { text: draft.petitionStatement, filename: `petition-${slug}.txt`, label: "Petition" };
      case "social":
        return { text: draft.socialPost, filename: `social-post.txt`, label: "Social post" };
      case "actionPlan":
        return {
          text: draft.actionPlan
            .map((a, i) => `${i + 1}. ${a.step} [${a.timeframe}]\n   ${a.detail}`)
            .join("\n\n"),
          filename: `action-plan-${slug}.txt`,
          label: "Action plan",
        };
      case "qaPrep":
        return {
          text: draft.qaPrep
            .map((q, i) => `Q${i + 1}: ${q.question}\nA: ${q.response}`)
            .join("\n\n"),
          filename: `qa-prep-${slug}.txt`,
          label: "Q&A prep",
        };
    }
  }

  const { text: currentText, filename: currentFilename, label: currentLabel } = getTabContent();
  const currentTarget = WORD_TARGETS[activeTab];

  return (
    <div className="fade-in">
      {/* Subject header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-xs uppercase tracking-wider text-ink/50 mb-1">Re:</div>
          <h2 className="text-2xl md:text-3xl font-bold">{draft.subject}</h2>
          <p className="text-sm text-ink/60 mt-1">
            Addressed to {draft.addressee}
            {language !== "en" && (
              <span className="ml-2 text-accent">· {language.toUpperCase()}</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0 mt-1">
          <button
            onClick={() => {
              downloadTxt(`advocacy-package-${slugify(draft.subject)}.txt`, getAllContent());
              showToast("Full package downloaded");
            }}
            className="btn-ghost btn-sm"
            title="Download all 8 formats as one file"
          >
            ↓ Export All
          </button>
          <button
            onClick={() => window.print()}
            className="btn-ghost btn-sm"
            title="Print testimony"
          >
            🖨
          </button>
          <button
            onClick={onRegenerate}
            disabled={regenerating}
            className="btn-ghost btn-sm"
            title="Regenerate with same inputs"
          >
            {regenerating ? (
              <span className="inline-block w-3 h-3 border-2 border-ink/40 border-t-transparent rounded-full animate-spin" />
            ) : (
              "↻"
            )}
          </button>
        </div>
      </div>

      {/* Tab bar */}
      <div className="tab-bar" role="tablist" aria-label="Output formats">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            aria-controls={`${id}-panel-${tab.key}`}
            onClick={() => setActiveTab(tab.key)}
            className={`tab ${activeTab === tab.key ? "tab-active" : ""}`}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white border border-ink/15 border-t-0 rounded-b-lg">
        {/* Action bar */}
        <div className="flex items-center justify-between px-6 py-2.5 border-b border-ink/10">
          <div className="text-xs text-ink/40">
            {activeTab === "actionPlan"
              ? `${draft.actionPlan.length} steps`
              : activeTab === "qaPrep"
              ? `${draft.qaPrep.length} items`
              : activeTab === "testimony"
              ? `${wordCount(draft.testimony)} words`
              : null}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => copyText(currentText, currentLabel)}
              className="btn-ghost btn-sm"
            >
              Copy
            </button>
            <button
              onClick={() => {
                downloadTxt(currentFilename, currentText);
                showToast(`${currentLabel} downloaded`);
              }}
              className="btn-ghost btn-sm"
            >
              ↓ .txt
            </button>
          </div>
        </div>

        <div
          key={activeTab}
          id={`${id}-panel-${activeTab}`}
          role="tabpanel"
          className="p-6 md:p-10 tab-content-enter"
        >
          {/* ── Testimony ──────────────────────────────────── */}
          {activeTab === "testimony" && (
            <article className="testimony whitespace-pre-wrap text-ink">
              {draft.testimony}
            </article>
          )}

          {/* ── Speech ─────────────────────────────────────── */}
          {activeTab === "speech" && (
            <div className="space-y-6">
              <div className="whitespace-pre-wrap text-ink leading-relaxed">
                {draft.speech}
              </div>
              {currentTarget && (
                <WordCountMeter text={draft.speech} target={currentTarget} />
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-ink/10">
                <span className="text-sm text-ink/60">
                  {draft.speechWordCount} words · ~60 sec
                </span>
                <div className="flex items-center gap-2">
                  <button onClick={onPracticeMode} className="btn-ghost">
                    🎙️ Practice
                  </button>
                  <button onClick={onPodiumMode} className="btn-accent">
                    Enter Podium Mode →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Email ──────────────────────────────────────── */}
          {activeTab === "email" && (
            <div className="space-y-4">
              <div className="bg-paper/80 border border-ink/10 rounded px-4 py-3">
                <span className="text-xs uppercase tracking-wider text-ink/50">Subject: </span>
                <span className="font-semibold">{draft.email.subject}</span>
              </div>
              <div className="whitespace-pre-wrap text-ink leading-relaxed">
                {draft.email.body}
              </div>
              {currentTarget && (
                <WordCountMeter text={draft.email.body} target={currentTarget} />
              )}
              <div className="pt-4 border-t border-ink/10">
                <a
                  href={buildMailto("", draft.email.subject, draft.email.body)}
                  className="btn-accent inline-flex items-center gap-2"
                  title="Opens your email client with the subject and body pre-filled"
                >
                  📧 Send Email →
                </a>
                <p className="text-xs text-ink/40 mt-2">
                  Opens your email client with subject and body pre-filled. Add the recipient address before sending.
                </p>
              </div>
            </div>
          )}

          {/* ── Letter ─────────────────────────────────────── */}
          {activeTab === "letter" && (
            <div className="space-y-4">
              <h3 className="text-xl font-bold italic border-b border-ink/10 pb-3">
                {draft.letterToEditor.headline}
              </h3>
              <div className="whitespace-pre-wrap text-ink leading-relaxed">
                {draft.letterToEditor.body}
              </div>
              {currentTarget && (
                <WordCountMeter text={draft.letterToEditor.body} target={currentTarget} />
              )}
            </div>
          )}

          {/* ── Petition ───────────────────────────────────── */}
          {activeTab === "petition" && (
            <div className="space-y-4">
              <div className="bg-paper/80 border-2 border-ink/15 rounded-lg p-6 md:p-8 relative">
                <div className="absolute top-3 right-4 text-xs uppercase tracking-wider text-ink/30 font-semibold">
                  Petition
                </div>
                <div className="whitespace-pre-wrap text-ink leading-relaxed text-lg">
                  {draft.petitionStatement}
                </div>
                <div className="mt-6 pt-4 border-t border-ink/15 flex items-center justify-between">
                  <div className="text-sm text-ink/40 italic">Printed Name</div>
                  <div className="text-sm text-ink/40 italic">Signature &amp; Date</div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="w-[40%] border-b border-ink/30 mt-2 h-6" />
                  <div className="w-[40%] border-b border-ink/30 mt-2 h-6" />
                </div>
              </div>
              {currentTarget && (
                <WordCountMeter text={draft.petitionStatement} target={currentTarget} />
              )}
              <div className="pt-2">
                <a
                  href="https://www.change.org/start-a-petition"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost inline-flex items-center gap-2"
                  onClick={() => {
                    copyText(draft.petitionStatement, "Petition statement");
                    showToast("Petition copied — paste it on Change.org", "info");
                  }}
                >
                  ✍️ Start on Change.org →
                </a>
              </div>
            </div>
          )}

          {/* ── Social ─────────────────────────────────────── */}
          {activeTab === "social" && (
            <div className="space-y-4">
              <div className="bg-ink text-paper rounded-lg p-6 md:p-8 relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-accent via-accent-light to-accent opacity-80" />
                <div className="text-lg leading-relaxed mt-2">
                  {draft.socialPost}
                </div>
              </div>
              {currentTarget && (
                <WordCountMeter text={draft.socialPost} target={currentTarget} />
              )}
              <div className="flex items-center gap-3 pt-2">
                <a
                  href={buildTweetIntent(draft.socialPost)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-ghost inline-flex items-center gap-2"
                >
                  Post on 𝕏 →
                </a>
                <button
                  onClick={() => copyText(draft.socialPost, "Social post")}
                  className="btn-ghost btn-sm"
                >
                  Copy for other platforms
                </button>
              </div>
            </div>
          )}

          {/* ── Action Plan ────────────────────────────────── */}
          {activeTab === "actionPlan" && (
            <div className="space-y-0">
              {draft.actionPlan.map((item, i) => (
                <div key={i} className="action-step">
                  <div className="flex items-start gap-4">
                    <div className="step-number">{i + 1}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2 mb-1">
                        <span className="font-semibold text-ink">{item.step}</span>
                        <span className="text-xs text-accent font-medium px-2 py-0.5 bg-accent/10 rounded-full whitespace-nowrap">
                          {item.timeframe}
                        </span>
                      </div>
                      <p className="text-sm text-ink/70 leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Q&A Prep ───────────────────────────────────── */}
          {activeTab === "qaPrep" && (
            <div className="space-y-0">
              {draft.qaPrep.map((item, i) => (
                <div key={i} className="qa-item">
                  <div className="qa-question">
                    <span className="text-accent font-bold mr-2">Q{i + 1}.</span>
                    {item.question}
                  </div>
                  <div className="qa-response">
                    {item.response}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
