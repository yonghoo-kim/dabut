-- 정기지출: 매월 N일에 정해진 금액을 자동으로 지출 등록한다.
-- next_due_on 이 오늘(소유자 시간대 기준) 이하가 되면 거래를 만들고 다음 달로 넘긴다.
-- 31일처럼 그 달에 없는 날은 그 달의 마지막 날로 맞춘다.
create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  amount numeric(12, 2) not null check (amount > 0),
  memo text check (memo is null or char_length(memo) <= 40),
  day_of_month smallint not null check (day_of_month between 1 and 31),
  next_due_on date not null,
  created_at timestamptz not null default now()
);

create index recurring_expenses_owner_id_idx on public.recurring_expenses (owner_id);
create index recurring_expenses_next_due_on_idx on public.recurring_expenses (next_due_on);

alter table public.recurring_expenses enable row level security;

create policy "recurring_expenses_select_owner" on public.recurring_expenses
  for select using (owner_id = auth.uid());
create policy "recurring_expenses_insert_owner" on public.recurring_expenses
  for insert with check (owner_id = auth.uid());
create policy "recurring_expenses_update_owner" on public.recurring_expenses
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "recurring_expenses_delete_owner" on public.recurring_expenses
  for delete using (owner_id = auth.uid());

-- month_start(해당 달 1일)에서 day 를 그 달 길이에 맞춰 자른 날짜.
create or replace function public.recurring_due_date(month_start date, day int)
returns date language sql immutable as $$
  select month_start + (least(day, extract(day from (date_trunc('month', month_start) + interval '1 month - 1 day'))::int) - 1);
$$;

-- 기한이 된 정기지출을 거래로 만든다. 로그인 사용자가 호출하면 본인 것만,
-- service role(크론, auth.uid() 없음)이 호출하면 전체를 처리한다.
-- 거래의 연결(공유 가계부)은 생성 시점의 연결을 따른다 (직접 입력할 때와 같은 규칙).
-- 앱을 한동안 안 열었으면 밀린 달까지 한 번에 채운다. 동시 호출은 행 잠금으로 막는다.
create or replace function public.generate_recurring_expenses()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  r record;
  today date;
  conn uuid;
  created integer := 0;
begin
  for r in
    select re.*, coalesce(p.timezone, 'Asia/Seoul') as tz
    from public.recurring_expenses re
    join public.profiles p on p.id = re.owner_id
    where (caller is null or re.owner_id = caller)
      and re.next_due_on <= (now() at time zone 'Pacific/Kiritimati')::date
    for update of re skip locked
  loop
    today := (now() at time zone r.tz)::date;
    select cm.connection_id into conn
    from public.connection_members cm
    where cm.user_id = r.owner_id
    order by cm.joined_at
    limit 1;
    while r.next_due_on <= today loop
      insert into public.transactions
        (connection_id, owner_id, category_id, type, amount, memo, occurred_at, created_by, payment_method_id)
      values
        (conn, r.owner_id, r.category_id, 'expense', r.amount, r.memo, r.next_due_on, r.owner_id, r.payment_method_id);
      created := created + 1;
      r.next_due_on := public.recurring_due_date((date_trunc('month', r.next_due_on) + interval '1 month')::date, r.day_of_month);
    end loop;
    update public.recurring_expenses set next_due_on = r.next_due_on where id = r.id;
  end loop;
  return created;
end $$;

revoke all on function public.generate_recurring_expenses() from public, anon;
grant execute on function public.generate_recurring_expenses() to authenticated, service_role;
