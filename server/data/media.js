// Queries for site_media: uploaded pictures and videos.
const { pool } = require("../db");

async function addFile(id, mime, data) {
  await pool.query(
    "insert into site_media (id, mime, data) values ($1, $2, $3)",
    [id, mime, data],
  );
}
// The newest files, at most max, without the files' contents -> [{ id, mime, size, created_at }]
async function listFiles(max) {
  const result = await pool.query(
    "select id, mime, length(data) as size, created_at from site_media order by created_at desc limit $1",
    [max],
  );
  return result.rows;
}
// What kind of file it is and how big -> { mime, size } or undefined
async function fileInfo(id) {
  const result = await pool.query(
    "select mime, length(data) as size from site_media where id = $1",
    [id],
  );
  return result.rows[0];
}
async function readFile(id) {
  const result = await pool.query("select data from site_media where id = $1", [
    id,
  ]);
  return result.rows[0].data;
}
// Part of a file: length bytes from start (the first byte is 0; Postgres counts from 1).
async function readFilePart(id, start, length) {
  const result = await pool.query(
    "select substring(data from $2 for $3) as part from site_media where id = $1",
    [id, start + 1, length],
  );
  return result.rows[0].part;
}
async function deleteFile(id) {
  await pool.query("delete from site_media where id = $1", [id]);
}

module.exports = {
  addFile,
  listFiles,
  fileInfo,
  readFile,
  readFilePart,
  deleteFile,
};
