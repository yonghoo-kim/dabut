import type { createClient } from "@/lib/supabase/server";

/**
 * 기한이 된 정기지출을 거래로 만든다 (로그인 사용자 본인 것만, DB 함수가 처리).
 * 가계부를 열 때마다 호출 — 크론을 기다리지 않고 그 날 바로 보이게 한다. 실패해도 화면은 그대로 띄운다.
 */
export async function runDueRecurringExpenses(supabase: Awaited<ReturnType<typeof createClient>>): Promise<void> {
  const { error } = await supabase.rpc("generate_recurring_expenses");
  if (error) console.error("generate_recurring_expenses failed:", error.message);
}
