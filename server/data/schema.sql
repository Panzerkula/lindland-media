-- The database tables. Run every time the server starts; tables that already exist are left as they are,
-- so a change to a table here has no effect on a database that already has it.

-- All text and settings of the site, as one JSON document (always the row with id 1).
create table if not exists site_content (
  id int primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Accounts for the admin page (besides the ADMIN_PASSWORD login, which is not stored here).
create table if not exists site_users (
  id serial primary key,
  username text not null unique,
  pass_hash text not null,
  role text not null default 'editor' check (role in ('owner', 'editor')),
  created_at timestamptz not null default now()
);

-- Messages from the contact form.
create table if not exists site_messages (
  id serial primary key,
  name text not null,
  email text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Uploaded pictures and videos, including the files themselves.
create table if not exists site_media (
  id text primary key,
  mime text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);
