// The inbox: messages sent through the contact form (editors only).
const express = require("express");
const { pool } = require("../db");
const { LIMITS } = require("../config");
const { requireAuth } = require("../auth");

const r = express.Router();

r.get("/api/messages", requireAuth, async (req, res, next) => {
  try {
    const r = await pool.query(
      "select id, name, email, message, created_at, is_read from site_messages order by created_at desc limit " +
        LIMITS.listSize,
    );
    res.set("Cache-Control", "no-store").json({
      unread: r.rows.filter((m) => !m.is_read).length,
      messages: r.rows,
    });
  } catch (e) {
    next(e);
  }
});
r.put(
  "/api/messages/:id",
  requireAuth,
  express.json({ limit: LIMITS.body.small }),
  async (req, res, next) => {
    try {
      if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
      await pool.query("update site_messages set is_read = $1 where id = $2", [
        !!(req.body && req.body.read),
        req.params.id,
      ]);
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  },
);

r.delete("/api/messages/:id", requireAuth, async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
    await pool.query("delete from site_messages where id = $1", [
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = r;
