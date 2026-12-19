// The site's content: what is saved in the database, topped up with anything new in data.js.
const { pool } = require("./db");
const { SEED, fillMissing } = require("./seed");

async function getContent() {
  const r = await pool.query("select data from site_content where id = 1");
  return fillMissing(r.rows[0].data, SEED);
}

module.exports = { getContent };
