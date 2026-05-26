/**
 * E-ink mode — global context + hook.
 *
 * Persists to localStorage under "hcp-eink-mode".
 * Falls back to prefers-reduced-motion when no stored preference exists.
 *
 * Sets data-eink="true" on <html> so CSS can target it without JS in the
 * render path (e.g. kill transitions before first paint).
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

type EinkCtx = { isEink: boolean; toggle: () => void };

const EinkContext = createContext<EinkCtx>({ isEink: false, toggle: () => {} });

const KEY = "hcp-eink-mode";

function readInitial(): boolean {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored !== null) return stored === "true";
  } catch {}
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

function applyDOM(on: boolean) {
  document.documentElement.dataset.eink = on ? "true" : "false";
  try { localStorage.setItem(KEY, String(on)); } catch {}
}

export function EinkModeProvider({ children }: { children: ReactNode }) {
  const [isEink, setIsEink] = useState(readInitial);

  useEffect(() => { applyDOM(isEink); }, [isEink]);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const handler = (e: MediaQueryListEvent) => {
      if (localStorage.getItem(KEY) === null) setIsEink(e.matches);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const toggle = useCallback(() => {
    setIsEink((prev) => { applyDOM(!prev); return !prev; });
  }, []);

  return (
    <EinkContext.Provider value={{ isEink, toggle }}>
      {children}
    </EinkContext.Provider>
  );
}

export function useEinkMode(): EinkCtx {
  return useContext(EinkContext);
}
