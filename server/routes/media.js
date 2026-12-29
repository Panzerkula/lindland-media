// Uploaded images: upload and library (editors only) and serving them (everyone).
const express = require("express");
const crypto = require("crypto");
const media = require("../data/media");
const { LIMITS } = require("../config");
const { requireAuth } = require("../auth");

const r = express.Router();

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

r.post("/api/media", requireAuth, readUpload, async (req, res, next) => {
  try {
    if (!Buffer.isBuffer(req.body) || !req.body.length)
      return res.status(415).json({
        error:
          "Send a JPEG, PNG, WebP or GIF (max 6 MB), or an MP4 or WebM video (max 25 MB)",
      });
    const id = crypto.randomUUID(),
      mime = req.headers["content-type"].split(";")[0];
    await media.addFile(id, mime, req.body);
    // Videos get a file ending in their address (/media/<id>.mp4) so the site can tell them from photos.
    res.json({ id, url: "/media/" + id + (LIMITS.video.ext[mime] || "") });
  } catch (e) {
    next(e);
  }
});

r.get("/api/media", requireAuth, async (req, res, next) => {
  try {
    const files = await media.listFiles(LIMITS.listSize);
    res.set("Cache-Control", "no-store").json(
      files.map((m) => ({
        id: m.id,
        url: "/media/" + m.id + (LIMITS.video.ext[m.mime] || ""), // same address as after uploading
        mime: m.mime,
        size: +m.size,
        created: m.created_at,
      })),
    );
  } catch (e) {
    next(e);
  }
});

r.delete("/api/media/:id", requireAuth, async (req, res, next) => {
  try {
    await media.deleteFile(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

r.get("/media/:id", async (req, res, next) => {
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
    if (!LIMITS.video.types.includes(mime))
      return res.send(await media.readFile(id));
    // Videos are sent in pieces on request (Range), which browsers need to play and seek them (Safari insists).
    // Every piece carries the same ETag; Express would otherwise make a new one per piece, as if the file had changed.
    res.set({ "Accept-Ranges": "bytes", ETag: `"${id}"` });
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    let start = 0,
      end = size - 1;
    if (m && (m[1] || m[2])) {
      if (m[1]) {
        start = +m[1];
        if (m[2]) end = Math.min(+m[2], size - 1);
      } else {
        start = Math.max(size - +m[2], 0); // "the last N bytes"
      }
      if (start > end || start >= size) {
        res.set("Content-Range", "bytes */" + size);
        return res.sendStatus(416);
      }
      res.status(206).set("Content-Range", `bytes ${start}-${end}/${size}`);
    }
    res.send(await media.readFilePart(id, start, end - start + 1));
  } catch (e) {
    next(e);
  }
});

module.exports = r;
