// Who is logged in: signed cookie, accounts, passwords, login throttling.
const crypto = require("crypto");
const { pool } = require("./db");
const { SECRET, LIMITS } = require("./config");

const sha = (s) => crypto.createHash("sha256").update(s).digest();
const sign = (v) => crypto.createHmac("sha256", SECRET).update(v).digest("hex");
const safeEq = (a, b) => {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function makeToken(uid, ver) {
  const exp = Date.now() + LIMITS.sessionDays * 864e5,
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
const USERNAME = /^[a-z0-9._-]{3,32}$/;
const pwProblem = (pw) =>
  typeof pw !== "string" || pw.length < LIMITS.password.min
    ? "Password must be at least " + LIMITS.password.min + " characters"
    : pw.length > LIMITS.password.max
      ? "Password is too long"
      : "";

const attempts = new Map(); // ip -> {n, t}
function tooMany(ip) {
  const now = Date.now(),
    a = attempts.get(ip);
  if (!a || now - a.t > LIMITS.login.windowMs) {
    attempts.set(ip, { n: 0, t: now });
    return false;
  }
  return a.n >= LIMITS.login.attempts;
}

// The login cookie for a user (uid 0 = the ADMIN_PASSWORD login).
const cookieFor = (req, uid, ver) =>
  `sid=${makeToken(uid, ver)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${LIMITS.sessionDays * 86400}${req.secure ? "; Secure" : ""}`;
const clearCookie = "sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0";

// Used to spend the same time on an unknown username as on a wrong password.
let dummy;
const dummyHash = async () =>
  dummy || (dummy = await hashPw(crypto.randomBytes(8).toString("hex")));

module.exports = {
  sha,
  sign,
  safeEq,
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
};
