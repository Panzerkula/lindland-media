// The site's content (read by everyone, saved by logged-in editors) and the generated js/data.js.
const express = require("express");
const { pool } = require("../db");
const { getContent } = require("../content");
const { LIMITS } = require("../config");
const { requireAuth } = require("../auth");

const r = express.Router();

r.get("/api/content", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store").json(await getContent());
  } catch (e) {
    next(e);
  }
});

r.put(
  "/api/content",
  requireAuth,
  express.json({ limit: LIMITS.body.content }),
  async (req, res, next) => {
    try {
      const d = req.body;
      if (!d || typeof d !== "object" || Array.isArray(d))
        return res.status(400).json({ error: "Invalid content" });
      await pool.query(
        "update site_content set data = $1, updated_at = now() where id = 1",
        [JSON.stringify(d)],
      );
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  },
);

r.get("/js/data.js", async (req, res, next) => {
  try {
    const js =
      "// Generated from the database – edit content in /admin, not here.\nwindow.SITE_DATA = " +
      JSON.stringify(await getContent(), null, 2) +
      ";\n";
    res
      .set({
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store",
      })
      .send(js);
  } catch (e) {
    next(e);
  }
});

module.exports = r;
