"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import type {
  DiscoverySessionState,
  EnrichedCandidate,
  LeadMode,
} from "@/lib/types";
import {
  clearDiscoverySession,
  isDiscoveryPageReload,
  loadDiscoverySession,
  saveDiscoverySession,
} from "@/lib/types";

const EMPTY: DiscoverySessionState = {
  mode: "supplier",
  product: "",
  market: "",
  origin: "",
  certs: "",
  candidates: [],
  aiProvider: null,
  saveMessage: null,
};

function hydrateFromSession(): DiscoverySessionState {
  if (typeof window === "undefined") return EMPTY;

  if (isDiscoveryPageReload() && window.location.pathname === "/") {
    clearDiscoverySession();
    return EMPTY;
  }

  const saved = loadDiscoverySession();
  if (!saved) return EMPTY;

  return {
    ...saved,
    candidates: saved.candidates.map((c) => ({ ...c, verifying: false })),
  };
}

interface DiscoveryContextValue extends DiscoverySessionState {
  ready: boolean;
  setMode: (mode: LeadMode) => void;
  setProduct: (v: string) => void;
  setMarket: (v: string) => void;
  setOrigin: (v: string) => void;
  setCerts: (v: string) => void;
  setCandidates: React.Dispatch<React.SetStateAction<EnrichedCandidate[]>>;
  setAiProvider: (v: string | null) => void;
  setSaveMessage: (v: string | null) => void;
  clearResults: () => void;
  patch: (partial: Partial<DiscoverySessionState>) => void;
}

const DiscoveryContext = createContext<DiscoveryContextValue | null>(null);

export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [state, setState] = useState<DiscoverySessionState>(EMPTY);
  const [ready, setReady] = useState(false);
  const canPersistRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  useLayoutEffect(() => {
    setState(hydrateFromSession());
    canPersistRef.current = true;
    setReady(true);
  }, []);

  useEffect(() => {
    if (pathname !== "/") return;
    if (state.candidates.length > 0 || state.product.trim()) return;

    const saved = loadDiscoverySession();
    if (!saved) return;
    if (saved.candidates.length === 0 && !saved.product.trim()) return;

    setState({
      ...saved,
      candidates: saved.candidates.map((c) => ({ ...c, verifying: false })),
    });
  }, [pathname, state.candidates.length, state.product]);

  useEffect(() => {
    if (!canPersistRef.current) return;
    if (state.candidates.length === 0 && !state.product.trim()) return;
    saveDiscoverySession(state);
  }, [state]);

  useEffect(() => {
    const flush = () => {
      if (!canPersistRef.current) return;
      const current = stateRef.current;
      if (current.candidates.length === 0 && !current.product.trim()) return;
      saveDiscoverySession(current);
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });

    return () => {
      flush();
      window.removeEventListener("pagehide", flush);
    };
  }, []);

  const patch = useCallback((partial: Partial<DiscoverySessionState>) => {
    setState((prev) => ({ ...prev, ...partial }));
  }, []);

  const clearResults = useCallback(() => {
    setState((prev) => ({
      ...prev,
      candidates: [],
      aiProvider: null,
      saveMessage: null,
    }));
  }, []);

  const value = useMemo<DiscoveryContextValue>(
    () => ({
      ...state,
      ready,
      setMode: (mode) => setState((p) => ({ ...p, mode })),
      setProduct: (product) => setState((p) => ({ ...p, product })),
      setMarket: (market) => setState((p) => ({ ...p, market })),
      setOrigin: (origin) => setState((p) => ({ ...p, origin })),
      setCerts: (certs) => setState((p) => ({ ...p, certs })),
      setCandidates: (action) =>
        setState((p) => ({
          ...p,
          candidates:
            typeof action === "function" ? action(p.candidates) : action,
        })),
      setAiProvider: (aiProvider) => setState((p) => ({ ...p, aiProvider })),
      setSaveMessage: (saveMessage) => setState((p) => ({ ...p, saveMessage })),
      clearResults,
      patch,
    }),
    [state, ready, clearResults, patch]
  );

  return (
    <DiscoveryContext.Provider value={value}>{children}</DiscoveryContext.Provider>
  );
}

export function useDiscoveryStore(): DiscoveryContextValue {
  const ctx = useContext(DiscoveryContext);
  if (!ctx) {
    throw new Error("useDiscoveryStore must be used within DiscoveryProvider");
  }
  return ctx;
}
