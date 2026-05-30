"use client";
import * as React from "react";
import { Icon } from "./Icon";

export function Drawer({
  open, onClose, side = "right", title, children, widthClass = "max-w-sm",
}: {
  open: boolean;
  onClose: () => void;
  side?: "left" | "right" | "bottom";
  title?: React.ReactNode;
  children: React.ReactNode;
  widthClass?: string;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  const sideCls =
    side === "right"
      ? `right-0 top-0 h-full w-full ${widthClass}`
      : side === "left"
      ? `left-0 top-0 h-full w-full ${widthClass}`
      : "left-0 right-0 bottom-0 max-h-[85vh] rounded-t-3xl";
  const enter =
    side === "right"
      ? open ? "translate-x-0" : "translate-x-full"
      : side === "left"
      ? open ? "translate-x-0" : "-translate-x-full"
      : open ? "translate-y-0" : "translate-y-full";

  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-ink-900/40 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <div className={`absolute ${sideCls} flex flex-col bg-white shadow-2xl transition-transform duration-300 ${enter}`}>
        {(title !== undefined) && (
          <div className="flex items-center justify-between border-b border-ink-100 p-4">
            <div className="font-semibold text-ink-900">{title}</div>
            <button onClick={onClose} className="btn-icon btn-ghost" aria-label="Close"><Icon.X /></button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}
