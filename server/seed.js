// The default content (public/js/data.js) and the helper that tops up saved content with it.
const fs = require("fs");
const vm = require("vm");
const { PATHS } = require("./config");

function readSeed() {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync(PATHS.seed, "utf8"), context);
  return context.window.SITE_DATA;
}
const SEED = readSeed();
const clone = (object) => JSON.parse(JSON.stringify(object));
function fillMissing(target, defaults) {
  // add fields that exist in the seed file but not in the saved content
  Object.keys(defaults).forEach((key) => {
    if (target[key] === undefined) target[key] = clone(defaults[key]);
    else if (
      target[key] &&
      defaults[key] &&
      typeof target[key] === "object" &&
      typeof defaults[key] === "object" &&
      !Array.isArray(target[key]) &&
      !Array.isArray(defaults[key])
    )
      fillMissing(target[key], defaults[key]);
  });
  return target;
}

module.exports = { SEED, clone, fillMissing };
