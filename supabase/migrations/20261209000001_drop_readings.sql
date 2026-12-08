-- Readings are now published content (see 20261207000005_content.sql), readable
-- by everyone, so the private `readings` table is no longer needed. This
-- replaces the private readings section (spec 5.1). Irreversible: export any
-- old readings first. The migration that created the table
-- (20261207000002) was already applied and is left as it is.
drop table if exists public.readings;
