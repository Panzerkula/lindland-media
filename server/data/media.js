// Queries for site_media (uploaded pictures and videos) and site_media_versions (smaller versions of the pictures).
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
// What kind of file it is and how big -> { mime, size, width } or undefined (width: only pictures)
async function fileInfo(id) {
  const result = await pool.query(
    "select mime, length(data) as size, width from site_media where id = $1",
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
// ---------- smaller versions of pictures ----------
async function addVersion(id, width, data) {
  await pool.query(
    "insert into site_media_versions (media_id, width, data) values ($1, $2, $3) on conflict (media_id, width) do update set data = excluded.data",
    [id, width, data],
  );
}
// The version with this width -> Buffer or undefined
async function readVersion(id, width) {
  const result = await pool.query(
    "select data from site_media_versions where media_id = $1 and width = $2",
    [id, width],
  );
  return result.rowCount ? result.rows[0].data : undefined;
}
async function setSize(id, size) {
  await pool.query(
    "update site_media set width = $2, height = $3 where id = $1",
    [id, size.width, size.height],
  );
}
// Pictures with a known size (their versions are finished) -> [{ id, width, height }]
async function listSizes() {
  const result = await pool.query(
    "select id, width, height from site_media where width is not null",
  );
  return result.rows;
}
// Pictures of these types that still need their versions -> [id]
async function listUnfinished(types) {
  const result = await pool.query(
    "select id from site_media where width is null and mime = any($1) order by created_at",
    [types],
  );
  return result.rows.map((row) => row.id);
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
  addVersion,
  readVersion,
  setSize,
  listSizes,
  listUnfinished,
  deleteFile,
};
