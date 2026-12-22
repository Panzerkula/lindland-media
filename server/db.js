// Database connection and tables.
const { Pool } = require("pg");
const { DATABASE } = require("./config");
const { SEED } = require("./seed");

const pool = new Pool(DATABASE);
// An idle connection can be dropped at any time (e.g. the database restarts). Without this listener
// that would crash the whole server; with it, the pool just opens a new connection when needed.
pool.on("error", (e) =>
  console.error("Idle database connection lost:", e.message),
);

async function initDb() {
  await pool.query(
    `create table if not exists site_content (id int primary key, data jsonb not null, updated_at timestamptz not null default now())`,
  );
  await pool.query(
    `create table if not exists site_users (id serial primary key, username text not null unique, pass_hash text not null, role text not null default 'editor' check (role in ('owner','editor')), created_at timestamptz not null default now())`,
  );
  await pool.query(
    `create table if not exists site_messages (id serial primary key, name text not null, email text not null, message text not null, is_read boolean not null default false, created_at timestamptz not null default now())`,
  );
  await pool.query(
    `create table if not exists site_media (id text primary key, mime text not null, data bytea not null, created_at timestamptz not null default now())`,
  );
  const r = await pool.query("select 1 from site_content where id = 1");
  if (!r.rowCount) {
    // first run: seed from public/js/data.js
    await pool.query("insert into site_content (id, data) values (1, $1)", [
      JSON.stringify(SEED),
    ]);
    console.log("Seeded content from public/js/data.js");
  }
}

module.exports = { pool, initDb };
