"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  createRecurringExpense,
  deleteRecurringExpense,
  listRecurringExpenses,
  type RecurringExpense,
} from "@/lib/actions/recurring-expenses";
import type { PaymentMethod } from "@/lib/actions/payment-methods";
import { buttonClass } from "@/components/ui/button";
import { inputClass, errorClass } from "@/components/ui/field";
import { Spinner } from "@/components/ui/submit-button";
import { CategoryIcon, formatWon } from "@/components/ledger/category-icon";
import { showToast } from "@/components/feedback/toast-bus";
import { formatWonPreview, parseWon } from "@/lib/ledger/parse-won";

const DELETE_CONFIRM_MS = 3000;
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

type CategoryOption = { id: string; name: string; icon: string | null };
type Draft = { day: string; amount: string; categoryId: string; memo: string; paymentMethodId: string };
const EMPTY_DRAFT: Draft = { day: "", amount: "", categoryId: "", memo: "", paymentMethodId: "" };

/**
 * Settings "정기지출" — 매월 N일 / 금액만 적으면 그 날마다 지출로 자동 등록된다.
 * (생성은 DB 함수 generate_recurring_expenses: 가계부를 열 때 + 하루 한 번 크론)
 */
export function RecurringExpensesManager({ paymentMethods }: { paymentMethods: PaymentMethod[] }) {
  const t = useTranslations("recurring");
  const [items, setItems] = useState<RecurringExpense[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    listRecurringExpenses().then(setItems);
    createClient()
      .from("categories")
      .select("id, name, icon")
      .eq("type", "expense")
      .order("name", { ascending: true })
      .then(({ data }) => setCategories((data ?? []) as CategoryOption[]));
  }, []);

  const amountParsed = parseWon(draft.amount);
  const amountPreview =
    "value" in amountParsed && amountParsed.value != null ? formatWonPreview(amountParsed.value) : null;

  function friendly(code: string) {
    return t.has(code) ? t(code) : t("failed");
  }

  function startAdd() {
    setDraft(EMPTY_DRAFT);
    setError(null);
    setAdding(true);
  }

  function submit() {
    if (pending) return;
    const day = Number(draft.day);
    if (!day) return setError(t("invalidDay"));
    const parsed = parseWon(draft.amount);
    if ("error" in parsed || !parsed.value) return setError(t("invalidAmount"));
    if (!draft.categoryId) return setError(t("categoryRequired"));
    setError(null);
    startTransition(async () => {
      const result = await createRecurringExpense({
        dayOfMonth: day,
        amount: parsed.value!,
        categoryId: draft.categoryId,
        memo: draft.memo,
        paymentMethodId: draft.paymentMethodId || null,
      });
      if (result.error || !result.item) {
        setError(friendly(result.error ?? "failed"));
        return;
      }
      const item = result.item;
      setItems((prev) =>
        [...prev, item].sort((a, b) => a.dayOfMonth - b.dayOfMonth)
      );
      setAdding(false);
      showToast(result.created ? "recurringCreatedToday" : "recurringSaved");
    });
  }

  function handleDelete(id: string) {
    if (pending) return;
    if (confirmingDeleteId !== id) {
      setConfirmingDeleteId(id);
      if (confirmTimer.current) clearTimeout(confirmTimer.current);
      confirmTimer.current = setTimeout(() => setConfirmingDeleteId(null), DELETE_CONFIRM_MS);
      return;
    }
    if (confirmTimer.current) clearTimeout(confirmTimer.current);
    setConfirmingDeleteId(null);
    startTransition(async () => {
      const result = await deleteRecurringExpense(id);
      if (result.error) {
        setError(friendly(result.error));
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
    });
  }

  function formatNext(dateKey: string) {
    const [, m, d] = dateKey.split("-").map(Number);
    return t("next", { month: m, day: d });
  }

  const selectClass = `${inputClass} appearance-none`;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-ink-muted">{t("hint")}</p>

      {error && !adding && (
        <p role="alert" className={errorClass}>
          {error}
        </p>
      )}

      {items.length === 0 && !adding && <p className="text-sm text-ink-muted">{t("empty")}</p>}

      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-2.5 rounded-2xl border border-line bg-surface px-3 py-2.5"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
              <CategoryIcon category={{ name: item.categoryName, icon: item.categoryIcon }} className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {item.memo || item.categoryName || t("untitled")}
              </p>
              <p className="truncate text-xs text-ink-muted">
                {t("everyMonth", { day: item.dayOfMonth })} · {formatNext(item.nextDueOn)}
              </p>
            </div>
            <span className="shrink-0 text-sm font-bold tabular-nums text-expense">{formatWon(item.amount)}</span>
            <button
              type="button"
              onClick={() => handleDelete(item.id)}
              disabled={pending}
              aria-label={t("delete")}
              className={buttonClass("danger", "shrink-0 px-2.5 py-1.5 text-xs")}
            >
              <Trash2 aria-hidden className="size-3.5" />
              {confirmingDeleteId === item.id ? t("deleteConfirm") : null}
            </button>
          </li>
        ))}
      </ul>

      {adding ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-2 p-3">
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-sm font-medium text-ink-muted">{t("monthly")}</span>
            <select
              value={draft.day}
              onChange={(e) => setDraft((d) => ({ ...d, day: e.target.value }))}
              aria-label={t("dayLabel")}
              className={`${selectClass} !w-20 text-center`}
            >
              <option value="">-</option>
              {DAYS.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
            <span className="shrink-0 text-sm font-medium text-ink-muted">{t("daySuffix")}</span>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={draft.amount}
              onChange={(e) => setDraft((d) => ({ ...d, amount: e.target.value }))}
              placeholder={t("amountPlaceholder")}
              aria-label={t("amountLabel")}
              className={`${inputClass} min-w-0 text-right`}
            />
          </div>
          {amountPreview && <p className="-mt-1 text-right text-xs text-brand">{amountPreview}</p>}

          <select
            value={draft.categoryId}
            onChange={(e) => setDraft((d) => ({ ...d, categoryId: e.target.value }))}
            aria-label={t("categoryLabel")}
            className={selectClass}
          >
            <option value="">{t("categoryPlaceholder")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={draft.memo}
            maxLength={40}
            onChange={(e) => setDraft((d) => ({ ...d, memo: e.target.value }))}
            placeholder={t("memoPlaceholder")}
            aria-label={t("memoLabel")}
            className={inputClass}
          />

          {paymentMethods.length > 0 && (
            <select
              value={draft.paymentMethodId}
              onChange={(e) => setDraft((d) => ({ ...d, paymentMethodId: e.target.value }))}
              aria-label={t("paymentMethodLabel")}
              className={selectClass}
            >
              <option value="">{t("paymentMethodPlaceholder")}</option>
              {paymentMethods.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          )}

          {error && (
            <p role="alert" className={errorClass}>
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => !pending && setAdding(false)}
              disabled={pending}
              className={buttonClass("ghost", "flex-1")}
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={pending}
              aria-busy={pending}
              className={buttonClass("primary", "flex-1")}
            >
              {pending && <Spinner />}
              {t("save")}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={startAdd}
          className={buttonClass("secondary", "justify-center border border-dashed border-line bg-transparent")}
        >
          <Plus aria-hidden className="size-4" /> {t("addButton")}
        </button>
      )}
    </div>
  );
}
