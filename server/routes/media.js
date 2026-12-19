// Uploaded images: upload and library (editors only) and serving them (everyone).
const express = require("express");
const crypto = require("crypto");
const { pool } = require("../db");
const { LIMITS } = require("../config");
const { requireAuth } = require("../auth");

const r = express.Router();

r.post(
  "/api/media",
  requireAuth,
  express.raw({ type: LIMITS.media.types, limit: LIMITS.media.maxBytes }),
  async (req, res, next) => {
    try {
      if (!Buffer.isBuffer(req.body) || !req.body.length)
        return res
          .status(415)
          .json({ error: "Send a JPEG, PNG, WebP or GIF (max 6 MB)" });
      const id = crypto.randomUUID();
      await pool.query(
        "insert into site_media (id, mime, data) values ($1, $2, $3)",
        [id, req.headers["content-type"].split(";")[0], req.body],
      );
      res.json({ id, url: "/media/" + id });
    } catch (e) {
      next(e);
    }
  },
);

r.get("/api/media", requireAuth, async (req, res, next) => {
  try {
    const r = await pool.query(
      "select id, mime, length(data) as size, created_at from site_media order by created_at desc limit " +
        LIMITS.listSize,
    );
    res.set("Cache-Control", "no-store").json(
      r.rows.map((m) => ({
        id: m.id,
        url: "/media/" + m.id,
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
    await pool.query("delete from site_media where id = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

r.get("/media/:id", async (req, res, next) => {
  try {
    const r = await pool.query(
      "select mime, data from site_media where id = $1",
      [req.params.id],
    );
    if (!r.rowCount) return res.sendStatus(404);
    res
      .set({
        "Content-Type": r.rows[0].mime,
        "Cache-Control": "public, max-age=31536000, immutable",
      })
      .send(r.rows[0].data);
  } catch (e) {
    next(e);
  }
});

module.exports = r;
