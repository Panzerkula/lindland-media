// Who is logged in: signed cookie, accounts, passwords, login throttling.
const crypto = require("crypto");
const { findUserById } = require("./data/users");
const { SECRET, LIMITS } = require("./config");

const sha256 = (text) => crypto.createHash("sha256").update(text).digest();
const sign = (value) =>
  crypto.createHmac("sha256", SECRET).update(value).digest("hex");
const safeEqual = (first, second) => {
  const first_buffer = Buffer.from(first),
    second_buffer = Buffer.from(second);
  return (
    first_buffer.length === second_buffer.length &&
    crypto.timingSafeEqual(first_buffer, second_buffer)
  );
};

function makeToken(user_id, version) {
  const expires = Date.now() + LIMITS.sessionDays * 864e5,
    body = expires + "." + user_id + "." + version;
  return body + "." + sign(body);
}
function readToken(token) {
  // -> { userId, version } or null
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || !(+parts[0] > Date.now())) return null;
  return safeEqual(sign(parts[0] + "." + parts[1] + "." + parts[2]), parts[3])
    ? { userId: parts[1], version: parts[2] }
    : null;
}
function getCookie(req) {
  const match = (req.headers.cookie || "").match(/(?:^|;\s*)sid=([^;]+)/);
  return match && match[1];
}
const passwordVersion = (hash) =>
  crypto.createHash("sha256").update(hash).digest("hex").slice(0, 10);
async function currentUser(req) {
  // -> { id, name, role } or null
  const token = readToken(getCookie(req));
  if (!token) return null;
  if (token.userId === "0")
    return { id: 0, name: "admin", role: "owner", env: true };
  if (!/^\d+$/.test(token.userId)) return null;
  const user = await findUserById(token.userId);
  if (!user || passwordVersion(user.pass_hash) !== token.version) return null; // deleted user or changed password
  return { id: user.id, name: user.username, role: user.role };
}
const requireAuth = (req, res, next) =>
  currentUser(req).then((user) => {
    if (!user) return res.status(401).json({ error: "Not logged in" });
    req.user = user;
    next();
  }, next);
const requireOwner = (req, res, next) =>
  requireAuth(req, res, () =>
    req.user.role === "owner"
      ? next()
      : res.status(403).json({ error: "Only owners can do this" }),
  );

const scrypt = (password, salt) =>
  new Promise((resolve, reject) =>
    crypto.scrypt(password, salt, 64, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return (
    "scrypt$" +
    salt.toString("hex") +
    "$" +
    (await scrypt(password, salt)).toString("hex")
  );
}
async function checkPassword(password, stored) {
  const [, salt, hash] = String(stored).split("$");
  return safeEqual(
    (await scrypt(password, Buffer.from(salt || "", "hex"))).toString("hex"),
    hash || "",
  );
}
const USERNAME = /^[a-z0-9._-]{3,32}$/;
const passwordProblem = (password) =>
  typeof password !== "string" || password.length < LIMITS.password.min
    ? "Password must be at least " + LIMITS.password.min + " characters"
    : password.length > LIMITS.password.max
      ? "Password is too long"
      : "";

const login_attempts = new Map(); // ip -> {n, t}
function tooManyAttempts(ip) {
  const now = Date.now(),
    entry = login_attempts.get(ip);
  if (!entry || now - entry.since > LIMITS.login.windowMs) {
    login_attempts.set(ip, { count: 0, since: now });
    return false;
  }
  return entry.count >= LIMITS.login.attempts;
}

// The login cookie for a user (user id 0 = the ADMIN_PASSWORD login).
const loginCookie = (req, user_id, version) =>
  `sid=${makeToken(user_id, version)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${LIMITS.sessionDays * 86400}${req.secure ? "; Secure" : ""}`;
const clear_cookie = "sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0";

// Used to spend the same time on an unknown username as on a wrong password.
let cached_dummy_hash;
const dummyHash = async () =>
  cached_dummy_hash ||
  (cached_dummy_hash = await hashPassword(
    crypto.randomBytes(8).toString("hex"),
  ));

module.exports = {
  sha256,
  sign,
  safeEqual,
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
};
