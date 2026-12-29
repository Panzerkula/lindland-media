// Database connection. The tables are in data/schema.sql, the queries in data/ (one file per table).
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { DATABASE } = require("./config");

const pool = new Pool(DATABASE);
// An idle connection can be dropped at any time (e.g. the database restarts). Without this listener
// that would crash the whole server; with it, the pool just opens a new connection when needed.
pool.on("error", (error) =>
  console.error("Idle database connection lost:", error.message),
);

// Create the tables that don't exist yet.
async function createTables() {
  await pool.query(
    fs.readFileSync(path.join(__dirname, "data", "schema.sql"), "utf8"),
  );
}

module.exports = { pool, createTables };
