// The public contact form. Messages go to the inbox in the editor (no e-mail service).
const express = require("express");
const crypto = require("crypto");
const { pool } = require("../db");
const { LIMITS, SITE_URL } = require("../config");
const { sign, safeEq } = require("../auth");
const { oneLine, cleanText, EMAIL_RE } = require("../text");

const C = LIMITS.contact;
const r = express.Router();

const contactHits = new Map(),
  contactSeen = new Map();
let contactDay = { d: "", n: 0 };

r.get("/api/contact-token", (req, res) => {
  // signed timestamp: proves the form was actually shown a moment ago
  const ts = Date.now();
  res
    .set("Cache-Control", "no-store")
    .json({ token: ts + "." + sign("contact." + ts) });
});

r.post(
  "/api/contact",
  express.json({ limit: LIMITS.body.contact }),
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
            h === req.get("host") || (SITE_URL && h === new URL(SITE_URL).host);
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
        now - +ts < C.minFormMs ||
        now - +ts > C.maxFormMs
      )
        return res.status(400).json({ error: "wait" });
      // 4. rate limits: per visitor per hour, and per day in total
      const hits = (contactHits.get(ip) || []).filter((t) => now - t < 3600e3);
      if (hits.length >= C.perHour)
        return res.status(429).json({ error: "limit" });
      const day = new Date(now).toISOString().slice(0, 10);
      if (contactDay.d !== day) contactDay = { d: day, n: 0 };
      if (contactDay.n >= C.perDay)
        return res.status(429).json({ error: "limit" });
      // 5. content
      const name = oneLine(b.name, C.maxLength.name),
        email = oneLine(b.email, C.maxLength.email),
        msg = cleanText(b.message, C.maxLength.message);
      if (!name || !EMAIL_RE.test(email) || msg.length < C.minMessage)
        return res.status(400).json({ error: "invalid" });
      if ((msg.match(/https?:\/\/|www\./gi) || []).length > C.maxLinks)
        return res.status(400).json({ error: "links" });
      const fp = crypto
        .createHash("sha256")
        .update(ip + "|" + msg)
        .digest("hex"); // same text twice in a short while = double click
      if (contactSeen.get(fp) > now - C.duplicateMs)
        return res.json({ ok: true });
      await pool.query(
        "insert into site_messages (name, email, message) values ($1, $2, $3)",
        [name, email, msg],
      );
      hits.push(now);
      contactHits.set(ip, hits);
      contactDay.n++;
      contactSeen.set(fp, now);
      if (contactSeen.size > C.rememberMax)
        for (const [k, t] of contactSeen)
          if (t < now - C.duplicateMs) contactSeen.delete(k);
      res.json({ ok: true });
    } catch (e) {
      console.error("Contact form error:", e.message);
      res.status(500).json({ error: "send_failed" });
    }
  },
);

module.exports = r;
