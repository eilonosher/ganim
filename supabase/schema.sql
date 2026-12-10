-- The same data model on Postgres (Supabase), for a move off Firebase. Not in use.
-- Managers are Supabase Auth users with an email; teachers are anonymous Auth users who joined with the teacher key.
create table orgs (
  id text primary key check (id ~ '^[a-z0-9]{8,40}$'),
  name text not null check (char_length(name) between 1 and 60),
  phone text not null default '' check (char_length(phone) <= 20),
  mph text not null default '' check (char_length(mph) <= 20),
  ch text not null default '' check (ch in ('', 'sms')),
  remind int not null default 120 check (remind between 5 and 1440),
  groups jsonb not null default '[]',      -- [{ "n": "חצב", "a": "2–3" }]
  teachers jsonb not null default '[]',    -- ["רינה", "דנה"]
  admins uuid[] not null,
  nt text not null check (char_length(nt) between 20 and 64),
  created_at bigint not null,
  u bigint not null
);
create table org_keys (org_id text primary key references orgs on delete cascade, tk text not null, mk text not null check (tk <> mk));
create table members (
  org_id text references orgs on delete cascade, uid uuid, role text not null check (role in ('teacher', 'manager')),
  key text not null, at bigint not null, primary key (org_id, uid)
);
create table trips (
  org_id text references orgs on delete cascade, id text check (id ~ '^[a-z0-9]{8,40}$'),
  by text not null check (char_length(by) between 1 and 40), grp text not null default '', age text not null default '',
  dest text not null check (char_length(dest) between 1 and 80),
  kids int not null check (kids between 1 and 300), staff int not null check (staff between 1 and 300),
  start bigint not null, eta bigint, r bigint not null,
  status text not null check (status in ('out', 'back', 'cancel')), back int check (back between 0 and 300),
  at bigint not null, month text not null check (month ~ '^[0-9]{4}-[0-9]{2}$'), uid uuid not null,
  primary key (org_id, id)
);
create index trips_status on trips (org_id, status);
create index trips_month on trips (org_id, month);
create index trips_start on trips (org_id, start);

alter table orgs enable row level security;
alter table org_keys enable row level security;
alter table members enable row level security;
alter table trips enable row level security;

create function is_admin(o text) returns boolean language sql stable security definer as
  $$ select exists (select 1 from orgs where id = o and auth.uid() = any (admins)) and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false $$;
create function is_member(o text) returns boolean language sql stable security definer as
  $$ select exists (select 1 from members where org_id = o and uid = auth.uid()) $$;

create policy org_read on orgs for select using (is_admin(id) or is_member(id));
create policy org_create on orgs for insert with check (admins = array[auth.uid()] and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
create policy org_update on orgs for update using (is_admin(id)) with check (auth.uid() = any (admins));
create policy keys_rw on org_keys for all using (is_admin(org_id)) with check (is_admin(org_id));
create policy member_read on members for select using (uid = auth.uid() or is_admin(org_id));
create policy member_join on members for insert with check (
  uid = auth.uid() and exists (select 1 from org_keys k where k.org_id = members.org_id
    and ((members.role = 'teacher' and members.key in (k.tk, k.mk)) or (members.role = 'manager' and members.key = k.mk))));
create policy member_leave on members for delete using (uid = auth.uid() or is_admin(org_id));
create policy trip_read on trips for select using (is_admin(org_id) or is_member(org_id));
create policy trip_create on trips for insert with check ((is_admin(org_id) or is_member(org_id)) and uid = auth.uid() and status = 'out' and back is null);
create policy trip_update on trips for update using ((is_admin(org_id) or is_member(org_id)) and (uid = auth.uid() or is_admin(org_id)) and status = 'out');
create policy trip_delete on trips for delete using (is_admin(org_id));
-- a second manager adding herself to admins, and "back/cancel are final" field checks, belong in a security-definer function or trigger
