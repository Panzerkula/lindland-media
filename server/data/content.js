// Queries for site_content: the site's content, one JSON document in the row with id 1.
const { pool } = require("../db");

// The content exactly as saved, or null if there is none yet. (server/content.js adds what is missing.)
async function loadContent() {
  const result = await pool.query("select data from site_content where id = 1");
  return result.rowCount ? result.rows[0].data : null;
}
async function createContent(content) {
  await pool.query("insert into site_content (id, data) values (1, $1)", [
    JSON.stringify(content),
  ]);
}
async function saveContent(content) {
  await pool.query(
    "update site_content set data = $1, updated_at = now() where id = 1",
    [JSON.stringify(content)],
  );
}

module.exports = { loadContent, createContent, saveContent };
