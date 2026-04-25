"use client";

import { useEffect, useRef, useState, useCallback } from "react";

type Props = {
  speech: string;
  language?: string;
  onClose: () => void;
};

// Web Speech API type declarations
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  length: number;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: Event & { error: string }) => void) | null;
}

const LANG_MAP: Record<string, string> = {
  en: "en-US",
  es: "es-ES",
  zh: "zh-CN",
  ko: "ko-KR",
  vi: "vi-VN",
  ar: "ar-SA",
};

function normalizeForMatch(w: string): string {
  return w.replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
}

function getSpeechRecognitionClass(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === "undefined") return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export default function SpeechPractice({ speech, language = "en", onClose }: Props) {
  const [supported, setSupported] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [matchedUpTo, setMatchedUpTo] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [currentWpm, setCurrentWpm] = useState(0);
  const [finished, setFinished] = useState(false);
  const [interimText, setInterimText] = useState("");

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const matchedRef = useRef(0);
  const scriptWordsRef = useRef<string[]>([]);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Split speech into words
  const scriptWords = speech.split(/\s+/).filter(Boolean);
  scriptWordsRef.current = scriptWords;
  const totalWords = scriptWords.length;

  // Check support
  useEffect(() => {
    if (!getSpeechRecognitionClass()) setSupported(false);
  }, []);

  // Esc to close
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Auto-scroll to current word
  useEffect(() => {
    if (scrollerRef.current && matchedUpTo > 0) {
      const highlighted = scrollerRef.current.querySelector(".practice-current");
      if (highlighted) {
        highlighted.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, [matchedUpTo]);

  const startListening = useCallback(() => {
    const SRClass = getSpeechRecognitionClass();
    if (!SRClass) return;

    const recognition = new SRClass();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = LANG_MAP[language] || "en-US";

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let fullTranscript = "";
      for (let i = 0; i < event.results.length; i++) {
        fullTranscript += event.results[i][0].transcript + " ";
      }

      // Check for interim
      const lastResult = event.results[event.results.length - 1];
      if (!lastResult.isFinal) {
        setInterimText(lastResult[0].transcript);
      } else {
        setInterimText("");
      }

      // Match spoken words against script
      const spokenWords = fullTranscript.trim().split(/\s+/).filter(Boolean);
      let matched = 0;

      for (const spoken of spokenWords) {
        if (matched >= scriptWordsRef.current.length) break;
        const expected = normalizeForMatch(scriptWordsRef.current[matched]);
        const spokenNorm = normalizeForMatch(spoken);

        // Fuzzy match: exact match or the spoken word starts with the expected (for partial recognition)
        if (
          spokenNorm === expected ||
          (expected.length > 3 && spokenNorm.startsWith(expected.slice(0, 3))) ||
          (spokenNorm.length > 3 && expected.startsWith(spokenNorm.slice(0, 3)))
        ) {
          matched++;
        }
      }

      if (matched > matchedRef.current) {
        matchedRef.current = matched;
        setMatchedUpTo(matched);

        // Check completion
        if (matched >= scriptWordsRef.current.length) {
          setFinished(true);
          recognition.stop();
        }
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (timerRef.current) clearInterval(timerRef.current);
    };

    recognition.onerror = (event) => {
      if (event.error !== "aborted" && event.error !== "no-speech") {
        console.error("Speech recognition error:", event.error);
      }
    };

    recognitionRef.current = recognition;
    matchedRef.current = matchedUpTo;
    startTimeRef.current = Date.now() - elapsedSec * 1000;

    // Timer for WPM and elapsed
    timerRef.current = setInterval(() => {
      if (startTimeRef.current == null) return;
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      setElapsedSec(elapsed);
      if (elapsed > 0) {
        setCurrentWpm(Math.round((matchedRef.current / elapsed) * 60));
      }
    }, 200);

    recognition.start();
    setIsListening(true);
  }, [language, matchedUpTo, elapsedSec]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    if (timerRef.current) clearInterval(timerRef.current);
    setIsListening(false);
  }, []);

  const reset = useCallback(() => {
    stopListening();
    setMatchedUpTo(0);
    setElapsedSec(0);
    setCurrentWpm(0);
    setFinished(false);
    setInterimText("");
    matchedRef.current = 0;
    startTimeRef.current = null;
  }, [stopListening]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (recognitionRef.current) recognitionRef.current.abort();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const completionPct = totalWords > 0 ? Math.round((matchedUpTo / totalWords) * 100) : 0;
  const displayTime = `${Math.floor(elapsedSec / 60)}:${Math.floor(elapsedSec % 60).toString().padStart(2, "0")}`;

  // Pacing assessment
  let paceLabel = "—";
  let paceColor = "text-ink/50";
  if (currentWpm > 0) {
    if (currentWpm < 120) {
      paceLabel = "Too slow";
      paceColor = "text-blue-400";
    } else if (currentWpm < 140) {
      paceLabel = "A bit slow";
      paceColor = "text-blue-300";
    } else if (currentWpm <= 160) {
      paceLabel = "Perfect pace";
      paceColor = "text-emerald-400";
    } else if (currentWpm <= 180) {
      paceLabel = "A bit fast";
      paceColor = "text-amber-400";
    } else {
      paceLabel = "Too fast";
      paceColor = "text-red-400";
    }
  }

  if (!supported) {
    return (
      <div className="fixed inset-0 bg-ink text-paper z-50 flex flex-col items-center justify-center p-8">
        <div className="text-center max-w-md">
          <div className="text-5xl mb-6">🎙️</div>
          <h2 className="text-2xl font-bold mb-3">Speech Recognition Not Available</h2>
          <p className="text-paper/70 mb-6">
            Your browser doesn&apos;t support the Web Speech API. Try Chrome, Edge, or Safari for speech practice.
          </p>
          <button onClick={onClose} className="bg-paper text-ink px-6 py-3 rounded font-semibold hover:opacity-90">
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-ink text-paper z-50 flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-paper/20">
        <div className="flex items-center gap-3">
          <div className="text-sm uppercase tracking-widest opacity-70">
            Speech Practice
          </div>
          {isListening && (
            <span className="practice-mic-pulse inline-block w-3 h-3 rounded-full bg-red-500" />
          )}
        </div>
        <button onClick={onClose} className="text-paper/70 hover:text-paper text-sm">
          Close (Esc)
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-px bg-paper/10 border-b border-paper/20">
        <div className="bg-ink px-4 py-3 text-center">
          <div className="text-2xl font-mono font-bold tabular-nums">{displayTime}</div>
          <div className="text-xs text-paper/50 uppercase tracking-wider">Time</div>
        </div>
        <div className="bg-ink px-4 py-3 text-center">
          <div className={`text-2xl font-mono font-bold tabular-nums ${paceColor}`}>{currentWpm || "—"}</div>
          <div className="text-xs text-paper/50 uppercase tracking-wider">WPM</div>
        </div>
        <div className="bg-ink px-4 py-3 text-center">
          <div className={`text-2xl font-mono font-bold ${paceColor}`}>{paceLabel}</div>
          <div className="text-xs text-paper/50 uppercase tracking-wider">Pacing</div>
        </div>
        <div className="bg-ink px-4 py-3 text-center">
          <div className="text-2xl font-mono font-bold tabular-nums">{completionPct}%</div>
          <div className="text-xs text-paper/50 uppercase tracking-wider">Complete</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-paper/10">
        <div
          className="h-full bg-emerald-400 transition-all duration-300"
          style={{ width: `${completionPct}%` }}
        />
      </div>

      {/* Script with highlights */}
      <div ref={scrollerRef} className="flex-1 overflow-y-auto px-6 md:px-16 py-12 md:py-20">
        <div className="max-w-3xl mx-auto">
          <div className="practice-script">
            {scriptWords.map((word, i) => {
              let cls = "practice-word";
              if (i < matchedUpTo) cls += " practice-matched";
              else if (i === matchedUpTo) cls += " practice-current";
              else cls += " practice-upcoming";
              return (
                <span key={i} className={cls}>
                  {word}{" "}
                </span>
              );
            })}
          </div>

          {interimText && (
            <div className="mt-8 pt-4 border-t border-paper/10">
              <div className="text-xs uppercase tracking-wider text-paper/30 mb-1">Hearing:</div>
              <div className="text-paper/50 italic">{interimText}</div>
            </div>
          )}
        </div>
        <div className="h-[30vh]" />
      </div>

      {/* Finished overlay */}
      {finished && (
        <div className="absolute inset-0 bg-ink/90 flex items-center justify-center z-10">
          <div className="text-center practice-score-enter">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-3xl font-bold mb-2">Great job!</h2>
            <p className="text-paper/70 text-lg mb-6">
              You covered {completionPct}% of your script in {displayTime}
              <br />
              at an average of {currentWpm} words per minute.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={reset}
                className="border border-paper/40 text-paper px-6 py-3 rounded hover:bg-paper/10 font-semibold"
              >
                Try Again
              </button>
              <button
                onClick={onClose}
                className="bg-paper text-ink px-6 py-3 rounded font-semibold hover:opacity-90"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 px-6 py-4 border-t border-paper/20">
        {!isListening && matchedUpTo === 0 && !finished && (
          <button
            onClick={startListening}
            className="bg-accent text-paper px-8 py-3 rounded font-semibold hover:opacity-90 flex items-center gap-2"
          >
            <span className="text-lg">🎙️</span> Start Practicing
          </button>
        )}
        {isListening && (
          <button
            onClick={stopListening}
            className="bg-paper text-ink px-6 py-3 rounded font-semibold hover:opacity-90"
          >
            ⬛ Stop
          </button>
        )}
        {!isListening && matchedUpTo > 0 && !finished && (
          <>
            <button
              onClick={startListening}
              className="bg-paper text-ink px-6 py-3 rounded font-semibold hover:opacity-90"
            >
              ▶ Resume
            </button>
            <button
              onClick={reset}
              className="border border-paper/40 text-paper px-6 py-3 rounded hover:bg-paper/10"
            >
              ↻ Reset
            </button>
          </>
        )}
        <div className="text-xs text-paper/40 ml-4">
          Speak clearly into your microphone. Words highlight as you match them.
        </div>
      </div>
    </div>
  );
}
