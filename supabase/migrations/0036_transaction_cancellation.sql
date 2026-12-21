-- 결제취소: 삭제 대신 cancelled_at만 세워서 기록은 남기고(취소선 + 배지로 표시),
-- 합계/통계 계산에서는 제외한다. 한번 취소하면 되돌릴 수 없음(UI에서 취소 버튼이 사라짐).
-- 수정 권한과 동일하게 연결된 상대방도 취소할 수 있다(0029_transactions_update_by_member
-- 의 update 정책을 그대로 따름 — 별도 정책 불필요).
alter table public.transactions add column cancelled_at timestamptz;
