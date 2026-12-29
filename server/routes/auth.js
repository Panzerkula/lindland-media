// Login, logout, accounts and "my password".
const express = require("express");
const crypto = require("crypto");
const users = require("../data/users");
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
      const user = await users.findUserByName(name);
      const ok = await checkPw(pw, user ? user.pass_hash : await dummyHash());
      if (!user || !ok) return fail();
      attempts.delete(ip);
      res
        .set("Set-Cookie", cookieFor(req, user.id, verOf(user.pass_hash)))
        .json({ ok: true });
    } catch (e) {
      next(e);
    }
  },
);

// ---- user accounts ----
r.get("/api/users", requireOwner, async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store").json(await users.listUsers());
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
      const added = await users.addUser(name, await hashPw(b.password), role);
      if (!added)
        return res.status(409).json({ error: "That username is taken" });
      res.status(201).json(added);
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
        await users.setRole(req.params.id, b.role);
      }
      if (b.password !== undefined) {
        const bad = pwProblem(b.password);
        if (bad) return res.status(400).json({ error: bad });
        await users.setPassword(req.params.id, await hashPw(b.password));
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
    await users.deleteUser(req.params.id);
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
      const user = await users.findUserById(req.user.id);
      if (
        typeof b.current !== "string" ||
        b.current.length > LIMITS.password.max ||
        !(await checkPw(b.current, user.pass_hash))
      )
        return res.status(401).json({ error: "Current password is wrong" });
      const h = await hashPw(b.password);
      await users.setPassword(req.user.id, h);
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
