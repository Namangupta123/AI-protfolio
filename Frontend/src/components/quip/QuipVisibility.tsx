"use client";

import { createContext, useContext, useEffect, useState } from "react";

const STORAGE_KEY = "quip-visible";

type QuipVisibilityContextValue = {
  visible: boolean | null;
  setVisible: (visible: boolean) => void;
};

const QuipVisibilityContext = createContext<QuipVisibilityContextValue | null>(null);

export function QuipVisibilityProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisibleState] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      setVisibleState(localStorage.getItem(STORAGE_KEY) !== "false");
    } catch {
      setVisibleState(true);
    }
  }, []);

  function setVisible(next: boolean) {
    setVisibleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // The preference still works for this page when storage is unavailable.
    }
  }

  return (
    <QuipVisibilityContext.Provider value={{ visible, setVisible }}>
      {children}
    </QuipVisibilityContext.Provider>
  );
}

export function useQuipVisibility() {
  const context = useContext(QuipVisibilityContext);
  if (!context) throw new Error("Quip visibility requires its provider");
  return context;
}
