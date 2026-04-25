"use client";

import { useState, useEffect, useCallback } from "react";
import type { DraftResponse, Tone } from "../api/draft/route";

export type HistoryEntry = {
  id: string;
  timestamp: number;
  subject: string;
  name: string;
  address: string;
  rant: string;
  tone: Tone;
  draft: DraftResponse;
};

const STORAGE_KEY = "ghost-writer-history";
const MAX_ENTRIES = 20;

function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as HistoryEntry[];
  } catch {
    return [];
  }
}

function saveHistory(entries: HistoryEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {
    // Storage full or unavailable — fail silently
  }
}

type Props = {
  onLoad: (entry: HistoryEntry) => void;
};

export function useHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    setEntries(loadHistory());
  }, []);

  const addEntry = useCallback(
    (entry: Omit<HistoryEntry, "id" | "timestamp">) => {
      const newEntry: HistoryEntry = {
        ...entry,
        id: crypto.randomUUID(),
        timestamp: Date.now(),
      };
      const updated = [newEntry, ...loadHistory()].slice(0, MAX_ENTRIES);
      saveHistory(updated);
      setEntries(updated);
    },
    []
  );

  const removeEntry = useCallback((id: string) => {
    const updated = loadHistory().filter((e) => e.id !== id);
    saveHistory(updated);
    setEntries(updated);
  }, []);

  const clearAll = useCallback(() => {
    saveHistory([]);
    setEntries([]);
  }, []);

  return { entries, addEntry, removeEntry, clearAll };
}

export default function History({ onLoad }: Props) {
  const [open, setOpen] = useState(false);
  const { entries, removeEntry, clearAll } = useHistory();

  function formatDate(ts: number): string {
    const d = new Date(ts);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  return (
    <>
      {/* Toggle button */}
      <button
        onClick={() => setOpen(!open)}
        className="history-toggle"
        title={open ? "Close history" : "View history"}
        aria-label={open ? "Close history" : "View history"}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
        {entries.length > 0 && (
          <span className="history-badge">{entries.length}</span>
        )}
      </button>

      {/* Overlay */}
      {open && (
        <div
          className="fixed inset-0 bg-ink/20 z-40"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Drawer */}
      <div className={`drawer ${open ? "drawer-open" : ""}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-ink/15">
          <h3 className="font-semibold text-sm uppercase tracking-wider text-ink/70">
            History
          </h3>
          <div className="flex items-center gap-3">
            {entries.length > 0 && (
              <button
                onClick={clearAll}
                className="text-xs text-ink/40 hover:text-accent transition-colors"
              >
                Clear all
              </button>
            )}
            <button
              onClick={() => setOpen(false)}
              className="text-ink/50 hover:text-ink transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {entries.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-ink/40">
              <div className="text-3xl mb-3 opacity-30">📜</div>
              No testimonies yet.
              <br />
              Generate your first one.
            </div>
          ) : (
            <div className="divide-y divide-ink/10">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="px-5 py-4 hover:bg-ink/5 transition-colors group"
                >
                  <button
                    onClick={() => {
                      onLoad(entry);
                      setOpen(false);
                    }}
                    className="w-full text-left"
                  >
                    <div className="font-semibold text-sm leading-snug mb-1 line-clamp-2">
                      {entry.subject}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-ink/50">
                      <span>{formatDate(entry.timestamp)}</span>
                      <span className="w-1 h-1 rounded-full bg-ink/20" />
                      <span className="capitalize">{entry.tone}</span>
                    </div>
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeEntry(entry.id);
                    }}
                    className="text-xs text-ink/30 hover:text-accent mt-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
