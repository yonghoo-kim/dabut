"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, zonedDateParts } from "@/lib/dates/timezone";
import { firstRecurringDueDate } from "@/lib/ledger/recurring";
import { MAX_WON } from "@/lib/ledger/parse-won";

export type RecurringExpense = {
  id: string;
  memo: string | null;
  amount: number;
  dayOfMonth: number;
  nextDueOn: string;
  categoryId: string;
  categoryName: string | null;
  categoryIcon: string | null;
  paymentMethodId: string | null;
};

export type RecurringExpenseResult = { item?: RecurringExpense; created?: number; error?: string };

const MAX_MEMO_LENGTH = 40;
const SELECT_COLUMNS =
  "id, memo, amount, day_of_month, next_due_on, category_id, payment_method_id, categories(name, icon)";

type Row = {
  id: string;
  memo: string | null;
  amount: number | string;
  day_of_month: number;
  next_due_on: string;
  category_id: string;
  payment_method_id: string | null;
  categories: { name: string; icon: string | null } | null;
};

function toItem(row: Row): RecurringExpense {
  return {
    id: row.id,
    memo: row.memo,
    amount: Number(row.amount),
    dayOfMonth: row.day_of_month,
    nextDueOn: row.next_due_on,
    categoryId: row.category_id,
    categoryName: row.categories?.name ?? null,
    categoryIcon: row.categories?.icon ?? null,
    paymentMethodId: row.payment_method_id,
  };
}

function revalidateLedger() {
  revalidatePath("/settings");
  revalidatePath("/ledger");
  revalidatePath("/ledger/stats");
  revalidatePath("/calendar");
}

export async function listRecurringExpenses(): Promise<RecurringExpense[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];
  const { data } = await supabase
    .from("recurring_expenses")
    .select(SELECT_COLUMNS)
    .eq("owner_id", user.id)
    .order("day_of_month", { ascending: true })
    .order("created_at", { ascending: true });
  return ((data ?? []) as unknown as Row[]).map(toItem);
}

/** 정기지출 등록. 매월 dayOfMonth 일에 amount 원이 지출로 자동 등록된다. */
export async function createRecurringExpense(input: {
  dayOfMonth: number;
  amount: number;
  categoryId: string;
  memo?: string | null;
  paymentMethodId?: string | null;
}): Promise<RecurringExpenseResult> {
  const day = Math.trunc(Number(input?.dayOfMonth));
  if (!Number.isFinite(day) || day < 1 || day > 31) return { error: "invalidDay" };
  const amount = Number(input?.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_WON) return { error: "invalidAmount" };
  const memo = (input?.memo ?? "").trim();
  if ([...memo].length > MAX_MEMO_LENGTH) return { error: "memoTooLong" };
  const categoryId = (input?.categoryId ?? "").trim();
  if (!categoryId) return { error: "categoryRequired" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "notAuthenticated" };

  // RLS decides visibility: only categories / payment methods the caller can see are accepted.
  const { data: category } = await supabase
    .from("categories")
    .select("id, type")
    .eq("id", categoryId)
    .maybeSingle();
  if (!category || category.type !== "expense") return { error: "categoryRequired" };

  const paymentMethodId = (input?.paymentMethodId ?? "").trim() || null;
  if (paymentMethodId) {
    const { data: method } = await supabase.from("payment_methods").select("id").eq("id", paymentMethodId).maybeSingle();
    if (!method) return { error: "failed" };
  }

  const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle();
  const today = zonedDateParts(new Date().toISOString(), profile?.timezone || DEFAULT_TIMEZONE);
  const nextDueOn = firstRecurringDueDate(today, day);

  const { data, error } = await supabase
    .from("recurring_expenses")
    .insert({
      owner_id: user.id,
      day_of_month: day,
      amount,
      category_id: categoryId,
      memo: memo || null,
      payment_method_id: paymentMethodId,
      next_due_on: nextDueOn,
    })
    .select(SELECT_COLUMNS)
    .single();
  if (error || !data) {
    console.error("createRecurringExpense failed:", error?.message);
    return { error: "failed" };
  }

  // 오늘이 바로 그 날이면 즉시 등록한다.
  const { data: created } = await supabase.rpc("generate_recurring_expenses");
  revalidateLedger();

  const item = toItem(data as unknown as Row);
  if (created) {
    const { data: refreshed } = await supabase.from("recurring_expenses").select("next_due_on").eq("id", item.id).maybeSingle();
    if (refreshed) item.nextDueOn = refreshed.next_due_on;
  }
  return { item, created: created ?? 0 };
}

export async function deleteRecurringExpense(id: string): Promise<RecurringExpenseResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "notAuthenticated" };
  const { error } = await supabase.from("recurring_expenses").delete().eq("id", id).eq("owner_id", user.id);
  if (error) {
    console.error("deleteRecurringExpense failed:", error.message);
    return { error: "failed" };
  }
  revalidatePath("/settings");
  return {};
}
