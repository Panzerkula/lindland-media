// Lindland Media – tiny CMS server: serves the SPA, stores content + images in Postgres.
const express = require("express");
const { Pool } = require("pg");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  console.error("ADMIN_PASSWORD environment variable is required.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL environment variable is required.");
  process.exit(1);
}
const SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash("sha256")
    .update("session:" + ADMIN_PASSWORD)
    .digest("hex");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_SSL === "false"
      ? false
      : { rejectUnauthorized: false },
});

// ---------- auth ----------
const sha = (s) => crypto.createHash("sha256").update(s).digest();
const sign = (v) => crypto.createHmac("sha256", SECRET).update(v).digest("hex");
const safeEq = (a, b) => {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function makeToken(uid, ver) {
  const exp = Date.now() + 7 * 864e5,
    body = exp + "." + uid + "." + ver;
  return body + "." + sign(body);
}
function readToken(t) {
  // -> { uid, ver } or null
  if (!t) return null;
  const p = t.split(".");
  if (p.length === 2)
    return +p[0] > Date.now() && safeEq(sign(p[0]), p[1])
      ? { uid: "0", ver: "0" }
      : null; // sessions from before user accounts existed
  if (p.length !== 4 || !(+p[0] > Date.now())) return null;
  return safeEq(sign(p[0] + "." + p[1] + "." + p[2]), p[3])
    ? { uid: p[1], ver: p[2] }
    : null;
}
function getCookie(req) {
  const m = (req.headers.cookie || "").match(/(?:^|;\s*)sid=([^;]+)/);
  return m && m[1];
}
const verOf = (hash) =>
  crypto.createHash("sha256").update(hash).digest("hex").slice(0, 10);
async function currentUser(req) {
  // -> { id, name, role } or null
  const t = readToken(getCookie(req));
  if (!t) return null;
  if (t.uid === "0") return { id: 0, name: "admin", role: "owner", env: true };
  if (!/^\d+$/.test(t.uid)) return null;
  const r = await pool.query(
    "select id, username, role, pass_hash from site_users where id = $1",
    [t.uid],
  );
  if (!r.rowCount || verOf(r.rows[0].pass_hash) !== t.ver) return null; // deleted user or changed password
  return { id: r.rows[0].id, name: r.rows[0].username, role: r.rows[0].role };
}
const requireAuth = (req, res, next) =>
  currentUser(req).then((u) => {
    if (!u) return res.status(401).json({ error: "Not logged in" });
    req.user = u;
    next();
  }, next);
const requireOwner = (req, res, next) =>
  requireAuth(req, res, () =>
    req.user.role === "owner"
      ? next()
      : res.status(403).json({ error: "Only owners can do this" }),
  );

// ---------- passwords ----------
const scrypt = (pw, salt) =>
  new Promise((ok, no) =>
    crypto.scrypt(pw, salt, 64, (e, k) => (e ? no(e) : ok(k))),
  );
async function hashPw(pw) {
  const salt = crypto.randomBytes(16);
  return (
    "scrypt$" +
    salt.toString("hex") +
    "$" +
    (await scrypt(pw, salt)).toString("hex")
  );
}
async function checkPw(pw, stored) {
  const [, salt, hash] = String(stored).split("$");
  return safeEq(
    (await scrypt(pw, Buffer.from(salt || "", "hex"))).toString("hex"),
    hash || "",
  );
}
let DUMMY_HASH;
const USERNAME = /^[a-z0-9._-]{3,32}$/;
const pwProblem = (pw) =>
  typeof pw !== "string" || pw.length < 10
    ? "Password must be at least 10 characters"
    : pw.length > 200
      ? "Password is too long"
      : "";

const attempts = new Map(); // ip -> {n, t}
function tooMany(ip) {
  const now = Date.now(),
    a = attempts.get(ip);
  if (!a || now - a.t > 15 * 60e3) {
    attempts.set(ip, { n: 0, t: now });
    return false;
  }
  return a.n >= 10;
}

// ---------- seed ----------
const SEED_PATH = path.join(__dirname, "public/js/data.js");
function readSeed() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(SEED_PATH, "utf8"), ctx);
  return ctx.window.SITE_DATA;
}
const SEED = readSeed();
const clone = (o) => JSON.parse(JSON.stringify(o));
function fillMissing(t, d) {
  // add fields that exist in the seed file but not in the saved content
  Object.keys(d).forEach((k) => {
    if (t[k] === undefined) t[k] = clone(d[k]);
    else if (
      t[k] &&
      d[k] &&
      typeof t[k] === "object" &&
      typeof d[k] === "object" &&
      !Array.isArray(t[k]) &&
      !Array.isArray(d[k])
    )
      fillMissing(t[k], d[k]);
  });
  return t;
}
async function getContent() {
  const r = await pool.query("select data from site_content where id = 1");
  return fillMissing(r.rows[0].data, SEED);
}

// ---------- database ----------
async function initDb() {
  await pool.query(
    `create table if not exists site_content (id int primary key, data jsonb not null, updated_at timestamptz not null default now())`,
  );
  await pool.query(
    `create table if not exists site_users (id serial primary key, username text not null unique, pass_hash text not null, role text not null default 'editor' check (role in ('owner','editor')), created_at timestamptz not null default now())`,
  );
  DUMMY_HASH = await hashPw(crypto.randomBytes(8).toString("hex"));
  await pool.query(
    `create table if not exists site_messages (id serial primary key, name text not null, email text not null, message text not null, is_read boolean not null default false, created_at timestamptz not null default now())`,
  );
  await pool.query(
    `create table if not exists site_media (id text primary key, mime text not null, data bytea not null, created_at timestamptz not null default now())`,
  );
  const r = await pool.query("select 1 from site_content where id = 1");
  if (!r.rowCount) {
    // first run: seed from public/js/data.js
    await pool.query("insert into site_content (id, data) values (1, $1)", [
      JSON.stringify(SEED),
    ]);
    console.log("Seeded content from public/js/data.js");
  }
}

// ---------- app ----------
const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});

app.get("/healthz", (req, res) => res.send("ok"));

app.get("/api/me", (req, res, next) =>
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

const cookieFor = (req, uid, ver) =>
  `sid=${makeToken(uid, ver)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${7 * 86400}${req.secure ? "; Secure" : ""}`;
app.post(
  "/api/login",
  express.json({ limit: "5kb" }),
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
      if (typeof pw !== "string" || pw.length > 200) return fail();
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
        r.rowCount ? r.rows[0].pass_hash : DUMMY_HASH,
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
app.get("/api/users", requireOwner, async (req, res, next) => {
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
app.post(
  "/api/users",
  requireOwner,
  express.json({ limit: "5kb" }),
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
app.put(
  "/api/users/:id",
  requireOwner,
  express.json({ limit: "5kb" }),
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
app.delete("/api/users/:id", requireOwner, async (req, res, next) => {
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
app.post(
  "/api/me/password",
  requireAuth,
  express.json({ limit: "5kb" }),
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
        b.current.length > 200 ||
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

app.post("/api/logout", (req, res) => {
  res
    .set("Set-Cookie", "sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0")
    .json({ ok: true });
});

app.get("/api/content", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store").json(await getContent());
  } catch (e) {
    next(e);
  }
});

app.put(
  "/api/content",
  requireAuth,
  express.json({ limit: "1mb" }),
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

const IMG_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
app.post(
  "/api/media",
  requireAuth,
  express.raw({ type: IMG_TYPES, limit: "6mb" }),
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

app.get("/api/media", requireAuth, async (req, res, next) => {
  try {
    const r = await pool.query(
      "select id, mime, length(data) as size, created_at from site_media order by created_at desc limit 300",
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

app.delete("/api/media/:id", requireAuth, async (req, res, next) => {
  try {
    await pool.query("delete from site_media where id = $1", [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.get("/media/:id", async (req, res, next) => {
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

// ---------- contact form ----------
const contactHits = new Map(),
  contactSeen = new Map();
let contactDay = { d: "", n: 0 };
const oneLine = (t, n) =>
  String(t == null ? "" : t)
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
const cleanText = (t, n) =>
  String(t == null ? "" : t)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, n);
const EMAIL_RE = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]{2,}$/;

app.get("/api/contact-token", (req, res) => {
  // signed timestamp: proves the form was actually shown a moment ago
  const ts = Date.now();
  res
    .set("Cache-Control", "no-store")
    .json({ token: ts + "." + sign("contact." + ts) });
});

app.post(
  "/api/contact",
  express.json({ limit: "10kb" }),
  async (req, res, next) => {
    try {
      const b = req.body && typeof req.body === "object" ? req.body : {},
        ip = req.ip,
        now = Date.now();
      // 1. only from this site's own pages
      const origin = req.get("origin");
      if (origin) {
        let ok = false;
        try {
          const h = new URL(origin).host;
          ok =
            h === req.get("host") ||
            (process.env.SITE_URL && h === new URL(process.env.SITE_URL).host);
        } catch (e) {}
        if (!ok) return res.status(403).json({ error: "forbidden" });
      }
      // 2. honeypot: a field humans never see. Bots fill it in; they get a fake "sent".
      if (b.website) return res.json({ ok: true });
      // 3. timing: the form must have been open for at least 3 seconds (and not days)
      const [ts, sig] = String(b.token || "").split(".");
      if (
        !ts ||
        !sig ||
        !safeEq(sign("contact." + ts), sig) ||
        now - +ts < 3000 ||
        now - +ts > 2 * 3600e3
      )
        return res.status(400).json({ error: "wait" });
      // 4. rate limits: 5 per hour per visitor, 40 per day in total (keeps the free e-mail quota safe)
      const hits = (contactHits.get(ip) || []).filter((t) => now - t < 3600e3);
      if (hits.length >= 5) return res.status(429).json({ error: "limit" });
      const day = new Date(now).toISOString().slice(0, 10);
      if (contactDay.d !== day) contactDay = { d: day, n: 0 };
      if (contactDay.n >= 40) return res.status(429).json({ error: "limit" });
      // 5. content
      const name = oneLine(b.name, 100),
        email = oneLine(b.email, 200),
        msg = cleanText(b.message, 5000);
      if (!name || !EMAIL_RE.test(email) || msg.length < 10)
        return res.status(400).json({ error: "invalid" });
      if ((msg.match(/https?:\/\/|www\./gi) || []).length > 2)
        return res.status(400).json({ error: "links" });
      const fp = crypto
        .createHash("sha256")
        .update(ip + "|" + msg)
        .digest("hex"); // same text twice in 10 minutes = double click
      if (contactSeen.get(fp) > now - 600e3) return res.json({ ok: true });
      await pool.query(
        "insert into site_messages (name, email, message) values ($1, $2, $3)",
        [name, email, msg],
      );
      hits.push(now);
      contactHits.set(ip, hits);
      contactDay.n++;
      contactSeen.set(fp, now);
      if (contactSeen.size > 500)
        for (const [k, t] of contactSeen)
          if (t < now - 600e3) contactSeen.delete(k);
      res.json({ ok: true });
    } catch (e) {
      console.error("Contact form error:", e.message);
      res.status(500).json({ error: "send_failed" });
    }
  },
);

// ---- inbox ----
app.get("/api/messages", requireAuth, async (req, res, next) => {
  try {
    const r = await pool.query(
      "select id, name, email, message, created_at, is_read from site_messages order by created_at desc limit 300",
    );
    res.set("Cache-Control", "no-store").json({
      unread: r.rows.filter((m) => !m.is_read).length,
      messages: r.rows,
    });
  } catch (e) {
    next(e);
  }
});
app.put(
  "/api/messages/:id",
  requireAuth,
  express.json({ limit: "1kb" }),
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

app.delete("/api/messages/:id", requireAuth, async (req, res, next) => {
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

app.get("/js/data.js", async (req, res, next) => {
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

const INDEX_HTML = fs.readFileSync(
  path.join(__dirname, "public", "index.html"),
  "utf8",
);

const escHtml = (t) =>
  String(t == null ? "" : t)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const clip = (t, n) => {
  t = String(t || "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t;
};

const slugify = (t) =>
  String(t || "")
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
function slugsOf(items) {
  const seen = {};
  return items.map((it) => {
    const base = slugify(it.slug || it.title) || "prosjekt";
    let s = base,
      k = 2;
    while (seen[s]) s = base + "-" + k++;
    seen[s] = 1;
    return s;
  });
}
const baseUrl = (req) =>
  (process.env.SITE_URL || req.protocol + "://" + req.get("host")).replace(
    /\/+$/,
    "",
  );
const absUrl = (req, u) =>
  !u
    ? ""
    : /^https?:\/\//i.test(u)
      ? u
      : baseUrl(req) + (u.charAt(0) === "/" ? "" : "/") + u;

function pageMeta(D, id, slug) {
  // -> { title, desc, image, status }
  const brand = D.brand || {},
    name = brand.name || "Lindland Media";
  const cats = (D.services && D.services.items) || [],
    items = (D.portfolio && D.portfolio.items) || [];
  const hero =
    (D.hero && (D.hero.image || ((D.hero.images || [])[0] || {}).image)) || "";
  const logo = brand.logoLight || brand.logoDark || "";
  const catImage = (it, n) => {
    const t = String(it.title || "")
      .trim()
      .toLowerCase();
    const c =
      cats.find(
        (x) =>
          String(x.title || "")
            .trim()
            .toLowerCase() === t,
      ) || cats[n];
    return (c && c.image) || it.image || "";
  };
  if (id === "portefolje" && slug) {
    const k = slugsOf(items).indexOf(slug);
    if (k < 0)
      return {
        title: "Fant ikke siden – " + name,
        desc: "",
        image: hero || logo,
        status: 404,
      };
    const it = items[k];
    return {
      title: it.title + " – " + name,
      desc: clip(it.body || it.text, 200),
      image:
        it.image ||
        (it.gallery && it.gallery[0] && it.gallery[0].image) ||
        catImage(it, k) ||
        hero,
      status: 200,
    };
  }
  if (id === "portefolje")
    return {
      title: "Portefølje – " + name,
      desc: clip(D.portfolio && D.portfolio.intro, 200),
      image: catImage(items[0] || {}, 0) || hero,
      status: 200,
    };
  if (id === "kontakt")
    return {
      title: "Kontakt meg – " + name,
      desc: clip(
        "Ta kontakt med " +
          name +
          (D.contact && D.contact.email ? " – " + D.contact.email : "") +
          (D.contact && D.contact.phone ? ", " + D.contact.phone : ""),
        200,
      ),
      image: hero || logo,
      status: 200,
    };
  return {
    title: name + (brand.tagline ? " – " + brand.tagline : ""),
    desc: clip((D.hero && D.hero.text) || "", 200),
    image: hero || logo,
    status: 200,
  };
}

function iconTags(req, brand) {
  const L = (brand && brand.faviconLight) || "",
    Dk = (brand && brand.faviconDark) || "";
  const tag = (u, media) =>
    '<link rel="icon" href="' +
    escHtml(absUrl(req, u)) +
    '"' +
    (media ? ' media="(prefers-color-scheme: dark)"' : "") +
    ">";
  if (L && Dk) return [tag(L), tag(Dk, true)];
  return L || Dk ? [tag(L || Dk)] : [];
}

async function sendPage(req, res, next, id, slug) {
  try {
    const D = await getContent(),
      m = pageMeta(D, id, slug);
    const url =
      baseUrl(req) +
      (id === "hjem"
        ? "/"
        : "/" + id + (slug ? "/" + encodeURIComponent(slug) : ""));
    const img = absUrl(req, m.image);
    const tags = [
      ...iconTags(req, D.brand),
      m.desc && '<meta name="description" content="' + escHtml(m.desc) + '">',
      '<link rel="canonical" href="' + escHtml(url) + '">',
      '<meta property="og:type" content="website">',
      '<meta property="og:locale" content="nb_NO">',
      '<meta property="og:site_name" content="' +
        escHtml((D.brand && D.brand.name) || "") +
        '">',
      '<meta property="og:title" content="' + escHtml(m.title) + '">',
      m.desc &&
        '<meta property="og:description" content="' + escHtml(m.desc) + '">',
      '<meta property="og:url" content="' + escHtml(url) + '">',
      img && '<meta property="og:image" content="' + escHtml(img) + '">',
      '<meta name="twitter:card" content="' +
        (img ? "summary_large_image" : "summary") +
        '">',
    ]
      .filter(Boolean)
      .join("\n");
    const html = INDEX_HTML.replace(/<link\s[^>]*\brel="icon"[^>]*>\s*/g, "") // the file ships with default icons; the saved ones replace them
      .replace(
        /<title>[\s\S]*?<\/title>/,
        () => "<title>" + escHtml(m.title) + "</title>",
      )
      .replace("</head>", () => tags + "\n</head>")
      .replace(
        '<main id="app"></main>',
        () =>
          '<main id="app"><noscript><h1>' +
          escHtml(m.title) +
          "</h1><p>" +
          escHtml(m.desc) +
          "</p></noscript></main>",
      );
    res
      .status(m.status)
      .set({
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      })
      .send(html);
  } catch (e) {
    next(e);
  }
}
app.get("/", (req, res, next) => sendPage(req, res, next, "hjem"));
app.get("/portefolje", (req, res, next) =>
  sendPage(req, res, next, "portefolje"),
);
app.get("/portefolje/:slug", (req, res, next) =>
  sendPage(req, res, next, "portefolje", req.params.slug),
);
app.get("/kontakt", (req, res, next) => sendPage(req, res, next, "kontakt"));
app.get(["/hjem", "/blogg", "/index.html"], (req, res) =>
  res.redirect(301, "/"),
);

app.get("/favicon.ico", async (req, res, next) => {
  try {
    const b = (await getContent()).brand || {},
      u = b.faviconLight || b.faviconDark;
    u ? res.redirect(302, u) : res.sendStatus(404);
  } catch (e) {
    next(e);
  }
});

app.get("/robots.txt", (req, res) =>
  res
    .type("text/plain")
    .send(
      "User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: " +
        baseUrl(req) +
        "/sitemap.xml\n",
    ),
);
app.get("/sitemap.xml", async (req, res, next) => {
  try {
    const D = await getContent(),
      b = baseUrl(req);
    const urls = [
      "/",
      "/portefolje",
      ...slugsOf((D.portfolio && D.portfolio.items) || []).map(
        (s) => "/portefolje/" + s,
      ),
      "/kontakt",
    ];
    res
      .type("application/xml")
      .send(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          urls
            .map((u) => "  <url><loc>" + escHtml(b + u) + "</loc></url>")
            .join("\n") +
          "\n</urlset>\n",
      );
  } catch (e) {
    next(e);
  }
});

app.use(
  express.static(path.join(__dirname, "public"), { extensions: ["html"] }),
);

app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ error: err.status === 413 ? "File too large" : "Server error" });
});

initDb()
  .then(() => app.listen(PORT, () => console.log("Listening on " + PORT)))
  .catch((e) => {
    console.error("Startup failed:", e);
    process.exit(1);
  });
