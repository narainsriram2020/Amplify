"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  speech: string;
  onClose: () => void;
};

const TOTAL_SECONDS = 60;

type FontSize = "small" | "medium" | "large" | "xl";
const FONT_SIZES: Record<FontSize, string> = {
  small: "clamp(1.2rem, 2.5vw, 1.6rem)",
  medium: "clamp(1.75rem, 3.5vw, 2.5rem)",
  large: "clamp(2.2rem, 4.5vw, 3.2rem)",
  xl: "clamp(2.8rem, 5.5vw, 4rem)",
};

type LineHeight = "compact" | "comfortable" | "spacious";
const LINE_HEIGHTS: Record<LineHeight, number> = {
  compact: 1.3,
  comfortable: 1.5,
  spacious: 1.9,
};

export default function Teleprompter({ speech, onClose }: Props) {
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(TOTAL_SECONDS);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [fontSize, setFontSize] = useState<FontSize>("medium");
  const [lineHeight, setLineHeight] = useState<LineHeight>("comfortable");
  const [highContrast, setHighContrast] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const startTimeRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    function tick() {
      if (startTimeRef.current == null) return;
      const elapsedMs = Date.now() - startTimeRef.current;
      const elapsedSec = elapsedMs / 1000;
      const left = Math.max(0, TOTAL_SECONDS - elapsedSec);
      setRemaining(left);

      if (scrollEnabled && scrollerRef.current) {
        const el = scrollerRef.current;
        const maxScroll = el.scrollHeight - el.clientHeight;
        if (maxScroll > 0) {
          // Finish scrolling at 58s so the last line lands just before the countdown ends.
          const progress = Math.min(1, elapsedSec / (TOTAL_SECONDS - 2));
          el.scrollTop = progress * maxScroll;
        }
      }

      if (left > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setRunning(false);
        startTimeRef.current = null;
      }
    }

    if (running) {
      if (startTimeRef.current == null) {
        startTimeRef.current = Date.now() - (TOTAL_SECONDS - remaining) * 1000;
      }
      rafRef.current = requestAnimationFrame(tick);
    }

    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, [running, scrollEnabled, remaining]);

  // Esc to close, Space to pause/resume
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === " ") {
        e.preventDefault();
        setRunning((r) => !r);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function start() {
    setRemaining(TOTAL_SECONDS);
    startTimeRef.current = null;
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
    setRunning(true);
  }

  function pause() {
    setRunning(false);
    if (startTimeRef.current != null) {
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      setRemaining(Math.max(0, TOTAL_SECONDS - elapsed));
      startTimeRef.current = null;
    }
  }

  function resume() {
    setRunning(true);
  }

  function reset() {
    setRunning(false);
    setRemaining(TOTAL_SECONDS);
    startTimeRef.current = null;
    if (scrollerRef.current) scrollerRef.current.scrollTop = 0;
  }

  const displaySec = Math.ceil(remaining);
  const progressPct = ((TOTAL_SECONDS - remaining) / TOTAL_SECONDS) * 100;
  const lowTime = remaining <= 10 && remaining > 0;

  const bgColor = highContrast ? "#000000" : undefined;
  const textColor = highContrast ? "#FFFFFF" : undefined;
  const fontWeight = highContrast ? 500 : undefined;

  return (
    <div
      className="fixed inset-0 bg-ink text-paper z-50 flex flex-col"
      style={{ background: bgColor, color: textColor }}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-paper/20">
        <div className="flex items-center gap-4">
          <div className="text-sm uppercase tracking-widest opacity-70">
            Podium Mode
          </div>
          <button
            onClick={() => setShowControls(!showControls)}
            className="text-paper/60 hover:text-paper text-sm transition-colors"
            title="Accessibility settings"
          >
            ⚙ Settings
          </button>
        </div>
        <button
          onClick={onClose}
          className="text-paper/70 hover:text-paper text-sm"
        >
          Close (Esc)
        </button>
      </div>

      {/* Accessibility controls panel */}
      {showControls && (
        <div className="px-6 py-4 border-b border-paper/20 bg-paper/5 fade-in">
          <div className="flex flex-wrap items-center gap-6">
            {/* Font size */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-paper/50 uppercase tracking-wider">Size</span>
              {(Object.keys(FONT_SIZES) as FontSize[]).map((size) => (
                <button
                  key={size}
                  onClick={() => setFontSize(size)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    fontSize === size
                      ? "bg-paper text-ink"
                      : "text-paper/60 hover:text-paper border border-paper/20"
                  }`}
                >
                  {size === "small" ? "A" : size === "medium" ? "A+" : size === "large" ? "A++" : "A+++"}
                </button>
              ))}
            </div>

            {/* Line spacing */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-paper/50 uppercase tracking-wider">Spacing</span>
              {(Object.keys(LINE_HEIGHTS) as LineHeight[]).map((lh) => (
                <button
                  key={lh}
                  onClick={() => setLineHeight(lh)}
                  className={`px-2.5 py-1 rounded text-xs font-medium transition-colors capitalize ${
                    lineHeight === lh
                      ? "bg-paper text-ink"
                      : "text-paper/60 hover:text-paper border border-paper/20"
                  }`}
                >
                  {lh}
                </button>
              ))}
            </div>

            {/* High contrast */}
            <label className="flex items-center gap-2 text-sm text-paper/70 cursor-pointer">
              <input
                type="checkbox"
                checked={highContrast}
                onChange={(e) => setHighContrast(e.target.checked)}
                className="accent-white"
              />
              High contrast
            </label>
          </div>
        </div>
      )}

      {/* Countdown */}
      <div className="px-6 py-5 text-center border-b border-paper/20">
        <div
          className={`text-7xl md:text-8xl font-mono font-bold tabular-nums ${
            lowTime ? "text-red-400 animate-pulse" : ""
          }`}
        >
          0:{displaySec.toString().padStart(2, "0")}
        </div>
        <div className="mt-3 h-2 bg-paper/10 rounded overflow-hidden max-w-xl mx-auto">
          <div
            className={`h-full transition-[width] duration-100 ease-linear ${
              lowTime ? "bg-red-400" : "bg-paper"
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Teleprompter scroller */}
      <div
        ref={scrollerRef}
        className="flex-1 overflow-y-auto px-6 md:px-16 py-16 md:py-24"
        style={{ scrollBehavior: "auto" }}
      >
        <div
          className="max-w-3xl mx-auto whitespace-pre-wrap"
          style={{
            fontFamily: "Georgia, serif",
            fontSize: FONT_SIZES[fontSize],
            lineHeight: LINE_HEIGHTS[lineHeight],
            fontWeight,
          }}
        >
          {speech}
          <div className="h-[40vh]" />
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 px-6 py-4 border-t border-paper/20">
        {!running && remaining === TOTAL_SECONDS && (
          <button
            onClick={start}
            className="bg-paper text-ink px-6 py-3 rounded font-semibold hover:opacity-90"
          >
            ▶ Start 1-Minute Timer
          </button>
        )}
        {running && (
          <button
            onClick={pause}
            className="bg-paper text-ink px-6 py-3 rounded font-semibold hover:opacity-90"
          >
            ❚❚ Pause (Space)
          </button>
        )}
        {!running && remaining < TOTAL_SECONDS && remaining > 0 && (
          <button
            onClick={resume}
            className="bg-paper text-ink px-6 py-3 rounded font-semibold hover:opacity-90"
          >
            ▶ Resume (Space)
          </button>
        )}
        {remaining < TOTAL_SECONDS && (
          <button
            onClick={reset}
            className="border border-paper/40 text-paper px-6 py-3 rounded hover:bg-paper/10"
          >
            ↻ Reset
          </button>
        )}
        <label className="flex items-center gap-2 text-sm opacity-80 ml-4">
          <input
            type="checkbox"
            checked={scrollEnabled}
            onChange={(e) => setScrollEnabled(e.target.checked)}
          />
          Auto-scroll
        </label>
      </div>
    </div>
  );
}
