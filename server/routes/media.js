// Uploaded images: upload and library (editors only) and serving them (everyone).
const express = require("express");
const crypto = require("crypto");
const media = require("../data/media");
const { LIMITS } = require("../config");
const { requireAuth } = require("../auth");
const { queueVersions } = require("../photos");

const router = express.Router();

const readImage = express.raw({
  type: LIMITS.media.types,
  limit: LIMITS.media.maxBytes,
});
const readVideo = express.raw({
  type: LIMITS.video.types,
  limit: LIMITS.video.maxBytes,
});
// Pick the size limit that belongs to what is being uploaded.
const readUpload = (req, res, next) =>
  (LIMITS.video.types.includes(
    String(req.headers["content-type"]).split(";")[0],
  )
    ? readVideo
    : readImage)(req, res, next);

router.post("/api/media", requireAuth, readUpload, async (req, res, next) => {
  try {
    if (!Buffer.isBuffer(req.body) || !req.body.length)
      return res.status(415).json({
        error:
          "Send a JPEG, PNG, WebP or GIF (max 6 MB), or an MP4 or WebM video (max 25 MB)",
      });
    const id = crypto.randomUUID(),
      mime = req.headers["content-type"].split(";")[0];
    await media.addFile(id, mime, req.body);
    queueVersions(id); // (carries on in the background)
    // Videos get a file ending in their address (/media/<id>.mp4) so the site can tell them from photos.
    res.json({ id, url: "/media/" + id + (LIMITS.video.ext[mime] || "") });
  } catch (error) {
    next(error);
  }
});

router.get("/api/media", requireAuth, async (req, res, next) => {
  try {
    const files = await media.listFiles(LIMITS.listSize);
    res.set("Cache-Control", "no-store").json(
      files.map((file) => ({
        id: file.id,
        url: "/media/" + file.id + (LIMITS.video.ext[file.mime] || ""), // same address as after uploading
        mime: file.mime,
        size: +file.size,
        created: file.created_at,
      })),
    );
  } catch (error) {
    next(error);
  }
});

router.delete("/api/media/:id", requireAuth, async (req, res, next) => {
  try {
    await media.deleteFile(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

router.get("/media/:id", async (req, res, next) => {
  try {
    const id = req.params.id.replace(/\.(mp4|webm)$/i, ""); // the file ending is only a label
    const info = await media.fileInfo(id);
    if (!info) return res.sendStatus(404);
    const { mime } = info,
      size = +info.size;
    res.set({
      "Content-Type": mime,
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    // ?w=800 asks for a smaller version of a photo.
    const wanted_width = +req.query.w;
    if (LIMITS.photo.versions.some(({ width }) => width === wanted_width)) {
      const version = await media.readVersion(id, wanted_width);
      if (version) return res.type("image/webp").send(version);
      // Not made yet: the full photo for now, but ask again soon.
      if (LIMITS.photo.types.includes(mime) && !info.width)
        res.set("Cache-Control", "public, max-age=60");
    }
    if (!LIMITS.video.types.includes(mime))
      return res.send(await media.readFile(id));
    // Videos are sent in pieces on request (Range), which browsers need to play and seek them (Safari insists).
    // Every piece carries the same ETag; Express would otherwise make a new one per piece, as if the file had changed.
    res.set({ "Accept-Ranges": "bytes", ETag: `"${id}"` });
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    let start = 0,
      end = size - 1;
    if (range && (range[1] || range[2])) {
      if (range[1]) {
        start = +range[1];
        if (range[2]) end = Math.min(+range[2], size - 1);
      } else {
        start = Math.max(size - +range[2], 0); // "the last N bytes"
      }
      if (start > end || start >= size) {
        res.set("Content-Range", "bytes */" + size);
        return res.sendStatus(416);
      }
      res.status(206).set("Content-Range", `bytes ${start}-${end}/${size}`);
    }
    res.send(await media.readFilePart(id, start, end - start + 1));
  } catch (error) {
    next(error);
  }
});

module.exports = router;
