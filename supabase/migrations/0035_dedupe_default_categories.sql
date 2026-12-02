-- 0033에서 기본(전역) 카테고리 '카페&베이커리'·'마트'·'편의점'의 이름을 바꾸면서,
-- 사용자가 이미 쓰던 자기 카테고리와 이름이 겹쳐 목록에 두 개씩 보이게 됐다.
-- (0033은 같은 범위끼리만 합쳐서, 전역 기본 ↔ 개인/연결 카테고리는 합쳐지지 않았음)
-- 0024/0025와 같은 원칙: 사용자 자기 카테고리가 있으면 전역 기본 쪽을 없앤다.
-- 기본 쪽에 붙어 있던 거래·정기지출은 같은 이름의 사용자 카테고리 중 가장 많이 쓰는 것으로 옮긴다.
-- 이름 비교는 공백·가운뎃점·& 차이를 무시한다 ('카페 베이커리' = '카페·베이커리' = '카페&베이커리').
create or replace function pg_temp.norm(n text) returns text language sql immutable as $$
  select regexp_replace(n, '[[:space:]·&/,.]', '', 'g')
$$;

do $$
declare
  target text;
  keep_id uuid;
begin
  foreach target in array array['카페·베이커리', '마트·편의점', '패션'] loop
    select c.id into keep_id
    from public.categories c
    where pg_temp.norm(c.name) = pg_temp.norm(target)
      and c.type = 'expense'
      and (c.owner_id is not null or c.connection_id is not null)
    order by (select count(*) from public.transactions t where t.category_id = c.id) desc, c.created_at
    limit 1;

    continue when keep_id is null;

    update public.transactions t
    set category_id = keep_id
    from public.categories d
    where t.category_id = d.id
      and pg_temp.norm(d.name) = pg_temp.norm(target) and d.type = 'expense'
      and d.owner_id is null and d.connection_id is null;

    update public.recurring_expenses r
    set category_id = keep_id
    from public.categories d
    where r.category_id = d.id
      and pg_temp.norm(d.name) = pg_temp.norm(target) and d.type = 'expense'
      and d.owner_id is null and d.connection_id is null;

    delete from public.categories d
    where pg_temp.norm(d.name) = pg_temp.norm(target) and d.type = 'expense'
      and d.owner_id is null and d.connection_id is null;

    -- 남은 카테고리 이름을 통일된 표기로 (같은 범위에 이미 그 이름이 있으면 그대로 둔다).
    update public.categories k
    set name = target
    where k.id = keep_id
      and k.name <> target
      and not exists (
        select 1 from public.categories o
        where o.id <> k.id and o.name = target and o.type = k.type
          and o.connection_id is not distinct from k.connection_id
          and o.owner_id is not distinct from k.owner_id
      );
  end loop;

  -- 카페·베이커리 아이콘은 커피잔으로.
  update public.categories set icon = 'coffee' where pg_temp.norm(name) = pg_temp.norm('카페·베이커리');
end $$;
