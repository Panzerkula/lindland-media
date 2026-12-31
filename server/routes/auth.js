// Login, logout, accounts and "my password".
const express = require("express");
const crypto = require("crypto");
const users = require("../data/users");
const { ADMIN_PASSWORD, LIMITS } = require("../config");
const {
  sha256,
  passwordVersion,
  currentUser,
  requireAuth,
  requireOwner,
  hashPassword,
  checkPassword,
  dummyHash,
  USERNAME,
  passwordProblem,
  login_attempts,
  tooManyAttempts,
  loginCookie,
  clear_cookie,
} = require("../auth");

const router = express.Router();

router.get("/api/me", (req, res, next) =>
  currentUser(req).then((user) => {
    res
      .set("Cache-Control", "no-store")
      .json(
        user
          ? { auth: true, name: user.name, role: user.role, env: !!user.env }
          : { auth: false },
      );
  }, next),
);

router.post(
  "/api/login",
  express.json({ limit: LIMITS.body.auth }),
  async (req, res, next) => {
    try {
      const ip = req.ip;
      if (tooManyAttempts(ip))
        return res
          .status(429)
          .json({ error: "Too many attempts. Try again later." });
      const password = req.body && req.body.password,
        name = String((req.body && req.body.username) || "")
          .trim()
          .toLowerCase();
      const fail = () => {
        login_attempts.get(ip).count++;
        res.status(401).json({ error: "Wrong username or password" });
      };
      if (typeof password !== "string" || password.length > LIMITS.password.max)
        return fail();
      if (name === "" || name === "admin") {
        // the original login: the ADMIN_PASSWORD from the server settings
        if (!crypto.timingSafeEqual(sha256(password), sha256(ADMIN_PASSWORD)))
          return fail();
        login_attempts.delete(ip);
        return res
          .set("Set-Cookie", loginCookie(req, 0, "0"))
          .json({ ok: true });
      }
      const user = await users.findUserByName(name);
      const password_ok = await checkPassword(
        password,
        user ? user.pass_hash : await dummyHash(),
      );
      if (!user || !password_ok) return fail();
      login_attempts.delete(ip);
      res
        .set(
          "Set-Cookie",
          loginCookie(req, user.id, passwordVersion(user.pass_hash)),
        )
        .json({ ok: true });
    } catch (error) {
      next(error);
    }
  },
);

// ---- user accounts ----
router.get("/api/users", requireOwner, async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store").json(await users.listUsers());
  } catch (error) {
    next(error);
  }
});
router.post(
  "/api/users",
  requireOwner,
  express.json({ limit: LIMITS.body.auth }),
  async (req, res, next) => {
    try {
      const body = req.body || {},
        name = String(body.username || "")
          .trim()
          .toLowerCase(),
        role = body.role === "owner" ? "owner" : "editor";
      if (!USERNAME.test(name))
        return res.status(400).json({
          error: "Username: 3-32 characters, a-z, 0-9, dot, dash or underscore",
        });
      if (name === "admin")
        return res
          .status(400)
          .json({ error: '"admin" is reserved for the main password login' });
      const problem = passwordProblem(body.password);
      if (problem) return res.status(400).json({ error: problem });
      const added = await users.addUser(
        name,
        await hashPassword(body.password),
        role,
      );
      if (!added)
        return res.status(409).json({ error: "That username is taken" });
      res.status(201).json(added);
    } catch (error) {
      next(error);
    }
  },
);
router.put(
  "/api/users/:id",
  requireOwner,
  express.json({ limit: LIMITS.body.auth }),
  async (req, res, next) => {
    try {
      if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
      const body = req.body || {};
      if (body.role !== undefined) {
        if (body.role !== "owner" && body.role !== "editor")
          return res
            .status(400)
            .json({ error: "Role must be owner or editor" });
        if (+req.params.id === req.user.id)
          return res
            .status(400)
            .json({ error: "You can't change your own role" });
        await users.setRole(req.params.id, body.role);
      }
      if (body.password !== undefined) {
        const problem = passwordProblem(body.password);
        if (problem) return res.status(400).json({ error: problem });
        await users.setPassword(
          req.params.id,
          await hashPassword(body.password),
        );
      }
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  },
);
router.delete("/api/users/:id", requireOwner, async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
    if (+req.params.id === req.user.id)
      return res
        .status(400)
        .json({ error: "You can't delete your own account" });
    await users.deleteUser(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});
router.post(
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
      const body = req.body || {},
        problem = passwordProblem(body.password);
      if (problem) return res.status(400).json({ error: problem });
      const user = await users.findUserById(req.user.id);
      if (
        typeof body.current !== "string" ||
        body.current.length > LIMITS.password.max ||
        !(await checkPassword(body.current, user.pass_hash))
      )
        return res.status(401).json({ error: "Current password is wrong" });
      const new_hash = await hashPassword(body.password);
      await users.setPassword(req.user.id, new_hash);
      res
        .set(
          "Set-Cookie",
          loginCookie(req, req.user.id, passwordVersion(new_hash)),
        )
        .json({ ok: true });
    } catch (error) {
      next(error);
    }
  },
);

router.post("/api/logout", (req, res) => {
  res.set("Set-Cookie", clear_cookie).json({ ok: true });
});

module.exports = router;
