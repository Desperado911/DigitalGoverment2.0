"use client";

import { createPortal } from "react-dom";
import type { ReactNode } from "react";

export function PrintSheet({ children, landscape = false }: { children: ReactNode; landscape?: boolean }) {
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={`print-sheet ${landscape ? "print-landscape" : "print-portrait"}`}>{children}</div>,
    document.body,
  );
}
