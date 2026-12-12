"use client";

import { useEffect } from "react";

const PICKER_TYPES = new Set(["date", "datetime-local", "time", "month", "week"]);

/** Opens the native date/time picker as soon as the input is clicked (not only the small icon). */
export function PickerOpener() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = e.target;
      if (!(el instanceof HTMLInputElement) || !PICKER_TYPES.has(el.type)) return;
      if (el.disabled || el.readOnly) return;
      try {
        el.showPicker();
      } catch {
        /* unsupported or already open */
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
