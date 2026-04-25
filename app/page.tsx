"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import Teleprompter from "./components/Teleprompter";
import SpeechPractice from "./components/SpeechPractice";
import ToneChips from "./components/ToneChips";
import LanguageSelector from "./components/LanguageSelector";
import Output from "./components/Output";
import BeforeAfter from "./components/BeforeAfter";
import History, { useHistory } from "./components/History";
import type { HistoryEntry } from "./components/History";
import type { Official } from "./api/officials/route";
import type { DraftResponse, Tone, Language } from "./api/draft/route";

type ProgressStep = {
  label: string;
  status: "pending" | "active" | "done";
};

const INITIAL_STEPS: ProgressStep[] = [
  { label: "Looking up local representatives", status: "pending" },
  { label: "Analyzing your concern", status: "pending" },
  { label: "Drafting testimony & speech", status: "pending" },
  { label: "Generating email, letter & petition", status: "pending" },
  { label: "Building action plan & Q\u0026A prep", status: "pending" },
  { label: "Finalizing all formats", status: "pending" },
];

const LANGUAGE_LABELS: Record<Language, string> = {
  en: "English",
  es: "Spanish",
  zh: "Chinese",
  ko: "Korean",
  vi: "Vietnamese",
  ar: "Arabic",
};

function useGenerationStats() {
  const [count, setCount] = useState(0);
  const [languages, setLanguages] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ghost-writer-gen-count");
      if (raw) setCount(parseInt(raw, 10) || 0);
      const langs = localStorage.getItem("ghost-writer-languages");
      if (langs) setLanguages(JSON.parse(langs));
    } catch { /* noop */ }
  }, []);

  const increment = useCallback((lang: string) => {
    setCount((prev) => {
      const next = prev + 1;
      try { localStorage.setItem("ghost-writer-gen-count", String(next)); } catch { /* noop */ }
      return next;
    });
    setLanguages((prev) => {
      const updated = prev.includes(lang) ? prev : [...prev, lang];
      try { localStorage.setItem("ghost-writer-languages", JSON.stringify(updated)); } catch { /* noop */ }
      return updated;
    });
  }, []);

  return { count, languages, increment };
}

export default function Home() {
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [rant, setRant] = useState("");
  const [tone, setTone] = useState<Tone>("firm");
  const [language, setLanguage] = useState<Language>("en");
  const [officials, setOfficials] = useState<Official[]>([]);
  const [lookupNote, setLookupNote] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTeleprompter, setShowTeleprompter] = useState(false);
  const [showPractice, setShowPractice] = useState(false);
  const [showBeforeAfter, setShowBeforeAfter] = useState(false);
  const [progressSteps, setProgressSteps] = useState<ProgressStep[]>(INITIAL_STEPS);
  const resultRef = useRef<HTMLDivElement>(null);
  const { addEntry } = useHistory();
  const { count: genCount, languages: usedLanguages, increment: incrementGen } = useGenerationStats();

  // Scroll to results after generation
  useEffect(() => {
    if (draft && resultRef.current) {
      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [draft]);

  // Keyboard shortcut: Cmd/Ctrl + Enter to generate
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        if (!loading) generate();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function advanceProgress(stepIndex: number) {
    setProgressSteps((prev) =>
      prev.map((s, i) => ({
        ...s,
        status: i < stepIndex ? "done" : i === stepIndex ? "active" : "pending",
      }))
    );
  }

  function completeAllProgress() {
    setProgressSteps((prev) => prev.map((s) => ({ ...s, status: "done" as const })));
  }

  const generate = useCallback(async () => {
    if (!rant.trim() || !address.trim()) {
      setError("Please fill in both the address and the rant.");
      return;
    }
    setError(null);
    setLoading(true);
    setDraft(null);
    setOfficials([]);
    setLookupNote(null);
    setShowBeforeAfter(false);
    setProgressSteps(INITIAL_STEPS.map((s) => ({ ...s, status: "pending" })));

    try {
      // Step 1: Look up officials
      advanceProgress(0);
      const officialsResp = await fetch("/api/officials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address }),
      });
      const officialsData = await officialsResp.json();
      if (!officialsResp.ok) {
        throw new Error(officialsData.error || "Officials lookup failed");
      }
      const foundOfficials: Official[] = officialsData.officials ?? [];
      setOfficials(foundOfficials);
      if (officialsData.note) setLookupNote(officialsData.note);

      // Step 2-5: Draft (simulated progress during the single API call)
      advanceProgress(1);
      const progressTimer1 = setTimeout(() => advanceProgress(2), 4000);
      const progressTimer2 = setTimeout(() => advanceProgress(3), 9000);
      const progressTimer3 = setTimeout(() => advanceProgress(4), 14000);
      const progressTimer4 = setTimeout(() => advanceProgress(5), 18000);

      const draftResp = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          address,
          rant,
          tone,
          language,
          officials: foundOfficials,
        }),
      });

      clearTimeout(progressTimer1);
      clearTimeout(progressTimer2);
      clearTimeout(progressTimer3);
      clearTimeout(progressTimer4);

      const draftData = await draftResp.json();
      if (!draftResp.ok) {
        throw new Error(draftData.error || "Drafting failed");
      }

      completeAllProgress();
      const result = draftData as DraftResponse;
      setDraft(result);
      incrementGen(language);

      // Save to history
      addEntry({
        subject: result.subject,
        name,
        address,
        rant,
        tone,
        draft: result,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      setError(msg);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, address, rant, tone, language, addEntry, incrementGen]);

  const handleHistoryLoad = useCallback((entry: HistoryEntry) => {
    setName(entry.name);
    setAddress(entry.address);
    setRant(entry.rant);
    setTone(entry.tone);
    setDraft(entry.draft);
    setOfficials([]);
    setLookupNote(null);
    setError(null);
    setShowBeforeAfter(false);
  }, []);

  return (
    <main className="min-h-screen">
      {/* Toast container */}
      <div id="toast-container" className="toast-container" />

      {/* History sidebar */}
      <History onLoad={handleHistoryLoad} />

      {/* Hero */}
      <header className="max-w-4xl mx-auto px-6 pt-16 pb-6">
        <div className="inline-block mb-4 px-3 py-1 text-xs uppercase tracking-[0.2em] border border-ink/30 rounded-full">
          Ghost Writer
        </div>
        <h1 className="text-5xl md:text-6xl font-bold leading-[1.08] mb-5">
          Rant here.
          <br />
          <span className="italic text-accent">Be heard</span> there.
        </h1>
        <p className="text-lg md:text-xl text-ink/70 max-w-2xl leading-relaxed">
          Write your complaint in plain English. Get back six
          publication-ready formats, a step-by-step action plan, and
          Q&amp;A prep for facing the council — in any language.
        </p>
      </header>

      {/* Stats bar */}
      {genCount > 0 && (
        <div className="max-w-4xl mx-auto px-6 pb-4">
          <div className="stats-bar">
            <div className="stat-item">
              <span className="stat-value">{genCount}</span>
              <span>{genCount === 1 ? "testimony" : "testimonies"} generated</span>
            </div>
            {usedLanguages.length > 1 && (
              <div className="stat-item">
                <span className="stat-value">{usedLanguages.length}</span>
                <span>languages used</span>
              </div>
            )}
            <div className="stat-item">
              <span className="stat-value">{genCount * 8}</span>
              <span>formats created</span>
            </div>
          </div>
        </div>
      )}

      {/* How it works */}
      <section className="max-w-4xl mx-auto px-6 pb-10">
        <div className="how-strip grid grid-cols-3 gap-4 md:gap-8">
          <div className="how-step">
            <div className="how-step-num">1</div>
            <h3 className="font-semibold mb-1">Rant</h3>
            <p className="text-sm text-ink/55">
              Write freely — slang, bullets, typos welcome.
            </p>
          </div>
          <div className="how-step">
            <div className="how-step-num">2</div>
            <h3 className="font-semibold mb-1">Transform</h3>
            <p className="text-sm text-ink/55">
              One AI call generates eight formal outputs.
            </p>
          </div>
          <div className="how-step">
            <div className="how-step-num">3</div>
            <h3 className="font-semibold mb-1">Act</h3>
            <p className="text-sm text-ink/55">
              Email, speak, petition, post — one click each.
            </p>
          </div>
        </div>
      </section>

      {/* Form */}
      <section className="max-w-4xl mx-auto px-6 pb-16">
        <div className="bg-white/60 border border-ink/20 rounded-lg p-6 md:p-8 space-y-5 shadow-sm slide-up">
          <div className="grid md:grid-cols-2 gap-5">
            <div>
              <label htmlFor="gw-name" className="block text-sm font-semibold mb-2">
                Your name
              </label>
              <input
                id="gw-name"
                className="field"
                placeholder="e.g. Jordan Rivera"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="gw-address" className="block text-sm font-semibold mb-2">
                Address <span className="text-accent">*</span>
              </label>
              <input
                id="gw-address"
                className="field"
                placeholder="Street, City, State, ZIP"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label htmlFor="gw-rant" className="block text-sm font-semibold mb-2">
              What&apos;s the issue? <span className="text-accent">*</span>
            </label>
            <textarea
              id="gw-rant"
              className="field min-h-[180px] resize-y"
              placeholder={`Rant freely. Slang, bullets, typos — all fine.\n\nExample: Route 1 and Campus Drive is genuinely dangerous. Students cross there every day and cars blow through the crosswalk doing 50. Someone's gonna die. We need a light or a speed camera or SOMETHING.`}
              value={rant}
              onChange={(e) => setRant(e.target.value)}
            />
            <p className="text-sm text-ink/45 mt-2">
              {rant.trim() ? rant.trim().split(/\s+/).filter(Boolean).length : 0} words
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            <ToneChips value={tone} onChange={setTone} disabled={loading} />
            <LanguageSelector value={language} onChange={setLanguage} disabled={loading} />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              onClick={generate}
              disabled={loading}
              className="btn-primary"
            >
              {loading ? (
                <>
                  <span className="inline-block w-4 h-4 border-2 border-paper border-t-transparent rounded-full animate-spin" />
                  Generating...
                </>
              ) : (
                <>Generate All Formats →</>
              )}
            </button>
            {!loading && (
              <span className="text-xs text-ink/35">
                <span className="kbd">⌘</span> + <span className="kbd">↵</span>
              </span>
            )}
            {error && (
              <span className="text-accent text-sm">⚠ {error}</span>
            )}
          </div>

          {/* Progress stepper */}
          {loading && (
            <div className="progress-stepper pt-3 border-t border-ink/10 fade-in">
              {progressSteps.map((step, i) => (
                <div key={i} className={`progress-step progress-step-${step.status}`}>
                  <div className="progress-step-icon">
                    {step.status === "done" ? "✓" : step.status === "active" ? "●" : (i + 1)}
                  </div>
                  <span>{step.label}</span>
                  {step.status === "active" && language !== "en" && i >= 2 && (
                    <span className="text-xs text-ink/40 ml-1">
                      ({LANGUAGE_LABELS[language]})
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Results */}
      {draft && (
        <section ref={resultRef} className="max-w-4xl mx-auto px-6 pb-24">
          {/* Officials */}
          {officials.length > 0 && (
            <div className="bg-white/60 border border-ink/20 rounded-lg p-6 mb-8 fade-in">
              <h2 className="text-sm font-semibold uppercase tracking-wider mb-4 text-ink/70">
                Who represents you
              </h2>
              <div className="grid md:grid-cols-2 gap-3">
                {officials.slice(0, 6).map((o, i) => (
                  <div
                    key={i}
                    className="border border-ink/15 rounded p-3 bg-paper"
                  >
                    <div className="font-semibold">{o.name}</div>
                    <div className="text-sm text-ink/70">{o.office}</div>
                    <div className="text-xs text-ink/50 mt-1 capitalize">
                      {o.level} {o.party ? `· ${o.party}` : ""}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {lookupNote && officials.length === 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-900 mb-8 fade-in">
              <strong>Note:</strong> {lookupNote}
            </div>
          )}

          {/* Before/After toggle */}
          <div className="mb-6">
            <button
              onClick={() => setShowBeforeAfter(!showBeforeAfter)}
              className="text-sm text-ink/50 hover:text-ink transition-colors flex items-center gap-2"
            >
              <span className={`transition-transform duration-200 inline-block ${showBeforeAfter ? "rotate-90" : ""}`}>
                ▸
              </span>
              {showBeforeAfter ? "Hide" : "Show"} transformation view
            </button>
          </div>

          {showBeforeAfter && (
            <BeforeAfter rant={rant} testimony={draft.testimony} />
          )}

          {/* Tabbed output */}
          <Output
            draft={draft}
            language={language}
            onPodiumMode={() => setShowTeleprompter(true)}
            onPracticeMode={() => setShowPractice(true)}
            onRegenerate={generate}
            regenerating={loading}
          />
        </section>
      )}

      {/* Footer */}
      <footer className="max-w-4xl mx-auto px-6 pb-10">
        <div className="border-t border-ink/10 pt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-ink/45">
            Drafted by Gemini. Always review before submitting — you&apos;re the
            one signing your name to it.
          </p>
          <p className="text-xs text-ink/30">
            Ghost Writer — civic advocacy for everyone
          </p>
        </div>
      </footer>

      {/* Overlays */}
      {showTeleprompter && draft && (
        <Teleprompter speech={draft.speech} onClose={() => setShowTeleprompter(false)} />
      )}

      {showPractice && draft && (
        <SpeechPractice
          speech={draft.speech}
          language={language}
          onClose={() => setShowPractice(false)}
        />
      )}
    </main>
  );
}
