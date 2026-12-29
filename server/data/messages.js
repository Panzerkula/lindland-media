// Queries for site_messages: messages from the contact form.
const { pool } = require("../db");

async function addMessage(name, email, message) {
  await pool.query(
    "insert into site_messages (name, email, message) values ($1, $2, $3)",
    [name, email, message],
  );
}
// The newest messages, at most max.
async function listMessages(max) {
  const result = await pool.query(
    "select id, name, email, message, created_at, is_read from site_messages order by created_at desc limit $1",
    [max],
  );
  return result.rows;
}
async function setRead(id, read) {
  await pool.query("update site_messages set is_read = $1 where id = $2", [
    read,
    id,
  ]);
}
async function deleteMessage(id) {
  await pool.query("delete from site_messages where id = $1", [id]);
}

module.exports = { addMessage, listMessages, setRead, deleteMessage };
