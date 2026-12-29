// Queries for site_users: the accounts for the admin page. Passwords are hashed before they get here.
const { pool } = require("../db");

// One user with the password hash -> { id, username, role, pass_hash } or undefined
async function findUserById(id) {
  const result = await pool.query(
    "select id, username, role, pass_hash from site_users where id = $1",
    [id],
  );
  return result.rows[0];
}
async function findUserByName(username) {
  const result = await pool.query(
    "select id, username, role, pass_hash from site_users where username = $1",
    [username],
  );
  return result.rows[0];
}
// Everyone, without password hashes (this list is sent to the browser).
async function listUsers() {
  const result = await pool.query(
    "select id, username, role, created_at from site_users order by username",
  );
  return result.rows;
}
// -> { id, username, role }, or null if the username is taken
async function addUser(username, pass_hash, role) {
  try {
    const result = await pool.query(
      "insert into site_users (username, pass_hash, role) values ($1, $2, $3) returning id, username, role",
      [username, pass_hash, role],
    );
    return result.rows[0];
  } catch (error) {
    if (error.code === "23505") return null; // Postgres' code for "must be unique"
    throw error;
  }
}
async function setRole(id, role) {
  await pool.query("update site_users set role = $1 where id = $2", [role, id]);
}
async function setPassword(id, pass_hash) {
  await pool.query("update site_users set pass_hash = $1 where id = $2", [
    pass_hash,
    id,
  ]);
}
async function deleteUser(id) {
  await pool.query("delete from site_users where id = $1", [id]);
}

module.exports = {
  findUserById,
  findUserByName,
  listUsers,
  addUser,
  setRole,
  setPassword,
  deleteUser,
};
