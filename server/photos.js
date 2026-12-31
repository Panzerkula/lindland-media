// Smaller versions of the uploaded photos, so that a phone doesn't have to download the full file for a small picture.
// They are made in the background, one at a time: when a photo is uploaded, and at start-up for photos that don't
// have them yet. The uploaded files themselves are never changed.
const media = require("./data/media");
const { LIMITS } = require("./config");

// Without the image library the site still works: everyone then gets the uploaded files.
let sharp = null;
try {
  sharp = require("sharp");
  sharp.cache(false); // (saves memory: the same photo is never needed twice)
  sharp.concurrency(1);
} catch (error) {
  console.warn("No smaller photo versions (run npm install):", error.message);
}

// -> { width, height } as the photo is shown, or null for something that isn't a readable photo
async function measure(data) {
  if (!sharp) return null;
  try {
    const shown_size = (await sharp(data).metadata()).autoOrient;
    return { width: shown_size.width, height: shown_size.height };
  } catch (error) {
    return null;
  }
}

async function makeVersions(id) {
  const info = await media.fileInfo(id);
  if (!info || !LIMITS.photo.types.includes(info.mime)) return;
  const original = await media.readFile(id),
    size = await measure(original);
  if (!size) return;
  for (const { width, quality } of LIMITS.photo.versions) {
    const data = await sharp(original)
      .rotate() // (phone photos can be stored sideways with a note about which way is up)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
    // Not worth it if it hardly saves anything: then the uploaded file is used.
    if (data.length < original.length * LIMITS.photo.worthIt)
      await media.addVersion(id, width, data);
    if (width >= size.width) break; // (wider versions would be the same)
  }
  // Last, because a photo with a known size counts as finished.
  await media.setSize(id, size);
}

let queue = Promise.resolve();
function queueVersions(id) {
  if (!sharp) return;
  queue = queue
    .then(() => makeVersions(id))
    .catch((error) => console.error("Photo " + id + ":", error.message));
}
async function queueUnfinished() {
  if (!sharp) return;
  (await media.listUnfinished(LIMITS.photo.types)).forEach(queueVersions);
}

module.exports = { queueVersions, queueUnfinished };
