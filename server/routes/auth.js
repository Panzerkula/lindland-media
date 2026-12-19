// Login, logout, accounts and "my password".
const express = require("express");
const crypto = require("crypto");
const { pool } = require("../db");
const { ADMIN_PASSWORD, LIMITS } = require("../config");
const {
  sha,
  verOf,
  currentUser,
  requireAuth,
  requireOwner,
  hashPw,
  checkPw,
  dummyHash,
  USERNAME,
  pwProblem,
  attempts,
  tooMany,
  cookieFor,
  clearCookie,
} = require("../auth");

const r = express.Router();

r.get("/api/me", (req, res, next) =>
  currentUser(req).then((u) => {
    res
      .set("Cache-Control", "no-store")
      .json(
        u
          ? { auth: true, name: u.name, role: u.role, env: !!u.env }
          : { auth: false },
      );
  }, next),
);

r.post(
  "/api/login",
  express.json({ limit: LIMITS.body.auth }),
  async (req, res, next) => {
    try {
      const ip = req.ip;
      if (tooMany(ip))
        return res
          .status(429)
          .json({ error: "Too many attempts. Try again later." });
      const pw = req.body && req.body.password,
        name = String((req.body && req.body.username) || "")
          .trim()
          .toLowerCase();
      const fail = () => {
        attempts.get(ip).n++;
        res.status(401).json({ error: "Wrong username or password" });
      };
      if (typeof pw !== "string" || pw.length > LIMITS.password.max)
        return fail();
      if (name === "" || name === "admin") {
        // the original login: the ADMIN_PASSWORD from the server settings
        if (!crypto.timingSafeEqual(sha(pw), sha(ADMIN_PASSWORD)))
          return fail();
        attempts.delete(ip);
        return res.set("Set-Cookie", cookieFor(req, 0, "0")).json({ ok: true });
      }
      const r = await pool.query(
        "select id, pass_hash from site_users where username = $1",
        [name],
      );
      const ok = await checkPw(
        pw,
        r.rowCount ? r.rows[0].pass_hash : await dummyHash(),
      );
      if (!r.rowCount || !ok) return fail();
      attempts.delete(ip);
      res
        .set(
          "Set-Cookie",
          cookieFor(req, r.rows[0].id, verOf(r.rows[0].pass_hash)),
        )
        .json({ ok: true });
    } catch (e) {
      next(e);
    }
  },
);

// ---- user accounts ----
r.get("/api/users", requireOwner, async (req, res, next) => {
  try {
    res
      .set("Cache-Control", "no-store")
      .json(
        (
          await pool.query(
            "select id, username, role, created_at from site_users order by username",
          )
        ).rows,
      );
  } catch (e) {
    next(e);
  }
});
r.post(
  "/api/users",
  requireOwner,
  express.json({ limit: LIMITS.body.auth }),
  async (req, res, next) => {
    try {
      const b = req.body || {},
        name = String(b.username || "")
          .trim()
          .toLowerCase(),
        role = b.role === "owner" ? "owner" : "editor";
      if (!USERNAME.test(name))
        return res.status(400).json({
          error: "Username: 3–32 characters, a–z, 0–9, dot, dash or underscore",
        });
      if (name === "admin")
        return res
          .status(400)
          .json({ error: '"admin" is reserved for the main password login' });
      const bad = pwProblem(b.password);
      if (bad) return res.status(400).json({ error: bad });
      try {
        const r = await pool.query(
          "insert into site_users (username, pass_hash, role) values ($1, $2, $3) returning id, username, role",
          [name, await hashPw(b.password), role],
        );
        res.status(201).json(r.rows[0]);
      } catch (e) {
        if (e.code === "23505")
          return res.status(409).json({ error: "That username is taken" });
        throw e;
      }
    } catch (e) {
      next(e);
    }
  },
);
r.put(
  "/api/users/:id",
  requireOwner,
  express.json({ limit: LIMITS.body.auth }),
  async (req, res, next) => {
    try {
      if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
      const b = req.body || {};
      if (b.role !== undefined) {
        if (b.role !== "owner" && b.role !== "editor")
          return res
            .status(400)
            .json({ error: "Role must be owner or editor" });
        if (+req.params.id === req.user.id)
          return res
            .status(400)
            .json({ error: "You can't change your own role" });
        await pool.query("update site_users set role = $1 where id = $2", [
          b.role,
          req.params.id,
        ]);
      }
      if (b.password !== undefined) {
        const bad = pwProblem(b.password);
        if (bad) return res.status(400).json({ error: bad });
        await pool.query("update site_users set pass_hash = $1 where id = $2", [
          await hashPw(b.password),
          req.params.id,
        ]);
      }
      res.json({ ok: true });
    } catch (e) {
      next(e);
    }
  },
);
r.delete("/api/users/:id", requireOwner, async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
    if (+req.params.id === req.user.id)
      return res
        .status(400)
        .json({ error: "You can't delete your own account" });
    await pool.query("delete from site_users where id = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});
r.post(
  "/api/me/password",
  requireAuth,
  express.json({ limit: LIMITS.body.auth }),
  async (req, res, next) => {
    try {
      if (req.user.env)
        return res.status(400).json({
          error:
            "The main admin password is set in the server settings (ADMIN_PASSWORD), not here",
        });
      const b = req.body || {},
        bad = pwProblem(b.password);
      if (bad) return res.status(400).json({ error: bad });
      const r = await pool.query(
        "select pass_hash from site_users where id = $1",
        [req.user.id],
      );
      if (
        typeof b.current !== "string" ||
        b.current.length > LIMITS.password.max ||
        !(await checkPw(b.current, r.rows[0].pass_hash))
      )
        return res.status(401).json({ error: "Current password is wrong" });
      const h = await hashPw(b.password);
      await pool.query("update site_users set pass_hash = $1 where id = $2", [
        h,
        req.user.id,
      ]);
      res
        .set("Set-Cookie", cookieFor(req, req.user.id, verOf(h)))
        .json({ ok: true });
    } catch (e) {
      next(e);
    }
  },
);

r.post("/api/logout", (req, res) => {
  res.set("Set-Cookie", clearCookie).json({ ok: true });
});

module.exports = r;
