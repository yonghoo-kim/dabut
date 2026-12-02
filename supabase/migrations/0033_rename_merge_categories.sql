-- 카테고리 이름 정리 (모든 범위: 기본/개인/연결 카테고리 + 거래 데이터).
--   옷              -> 패션
--   카페&베이커리   -> 카페·베이커리
--   마트, 편의점    -> 마트·편의점 (아이콘은 마트 것을 따른다)
-- 0032와 같은 방식: 같은 범위(유형/연결/소유자)에 새 이름이 이미 있으면 거래를 옮기고 옛 행을 지우고,
-- 없으면 옛 행의 이름만 바꾼다.
create or replace function pg_temp.merge_category(old_name text, new_name text) returns void
language plpgsql as $$
begin
  update public.transactions t
  set category_id = keep.id
  from public.categories old, public.categories keep
  where t.category_id = old.id
    and old.name = old_name
    and keep.name = new_name
    and keep.id <> old.id
    and keep.type = old.type
    and keep.connection_id is not distinct from old.connection_id
    and keep.owner_id is not distinct from old.owner_id;

  delete from public.categories old
  using public.categories keep
  where old.name = old_name
    and keep.name = new_name
    and keep.id <> old.id
    and keep.type = old.type
    and keep.connection_id is not distinct from old.connection_id
    and keep.owner_id is not distinct from old.owner_id;

  update public.categories set name = new_name where name = old_name;
end $$;

do $$
declare
  mart_icon text;
begin
  perform pg_temp.merge_category('옷', '패션');
  perform pg_temp.merge_category('카페&베이커리', '카페·베이커리');

  -- 마트 아이콘을 먼저 기억해 둔다 (기본 카테고리 > 개인/연결 순, 아이콘 있는 것 우선).
  select icon into mart_icon
  from public.categories
  where name = '마트' and icon is not null
  order by (owner_id is null and connection_id is null) desc, created_at
  limit 1;

  -- 마트를 먼저 이름 변경(같은 범위의 마트 행이 남는 쪽이 되도록) → 편의점을 그 안으로 합친다.
  perform pg_temp.merge_category('마트', '마트·편의점');
  perform pg_temp.merge_category('편의점', '마트·편의점');

  -- 편의점만 있던 범위도 마트 아이콘을 따르게 맞춘다. (마트 아이콘이 없으면 null → 앱의 이름 기본 아이콘 사용)
  update public.categories set icon = mart_icon where name = '마트·편의점';
end $$;
