-- Số lượt AI mỗi người mỗi ngày: admin đổi trong trang AI của admin (thay cho secret AI_DAILY_LIMIT).
-- Một dòng duy nhất (id luôn là true). ai-fill đọc bằng service role.

create table public.ai_settings (
  id boolean primary key default true check (id),
  daily_limit int not null default 50 check (daily_limit between 0 and 10000)
);

alter table public.ai_settings enable row level security;
create policy ai_settings_admin on public.ai_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.ai_settings from anon;
-- Chỉ sửa được dòng có sẵn: không thêm, không xoá
revoke insert, delete, truncate on public.ai_settings from authenticated;

insert into public.ai_settings (id) values (true);
