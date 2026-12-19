// The default content (public/js/data.js) and the helper that tops up saved content with it.
const fs = require("fs");
const vm = require("vm");
const { PATHS } = require("./config");

function readSeed() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(PATHS.seed, "utf8"), ctx);
  return ctx.window.SITE_DATA;
}
const SEED = readSeed();
const clone = (o) => JSON.parse(JSON.stringify(o));
function fillMissing(t, d) {
  // add fields that exist in the seed file but not in the saved content
  Object.keys(d).forEach((k) => {
    if (t[k] === undefined) t[k] = clone(d[k]);
    else if (
      t[k] &&
      d[k] &&
      typeof t[k] === "object" &&
      typeof d[k] === "object" &&
      !Array.isArray(t[k]) &&
      !Array.isArray(d[k])
    )
      fillMissing(t[k], d[k]);
  });
  return t;
}

module.exports = { SEED, clone, fillMissing };
