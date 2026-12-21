"use client";

import { useCallback, useState } from "react";
import { showToast } from "@/components/feedback/toast-bus";

/**
 * Marks an item cancelled immediately (it stays visible, struck through —
 * unlike useOptimisticRemoval, nothing disappears), runs the cancel, and
 * un-marks it (with an error toast) if the call fails. On success shows
 * `successToast`. There is no corresponding "un-cancel": once confirmed, a
 * cancelled id is never removed from the set by this hook.
 */
export function useOptimisticCancel(
  cancelFn: (id: string) => Promise<{ ok: boolean }>,
  successToast: string
) {
  const [cancelled, setCancelled] = useState<ReadonlySet<string>>(() => new Set());

  const cancel = useCallback(
    async (id: string) => {
      setCancelled((prev) => new Set(prev).add(id));
      const result = await cancelFn(id).catch(() => ({ ok: false }));
      if (result.ok) {
        showToast(successToast);
        return;
      }
      setCancelled((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      showToast("cancelFailed", "error");
    },
    [cancelFn, successToast]
  );

  const isCancelled = useCallback((id: string) => cancelled.has(id), [cancelled]);

  return { cancel, isCancelled };
}
