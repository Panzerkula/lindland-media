// The public contact form. Messages go to the inbox in the editor (no e-mail service).
const express = require("express");
const crypto = require("crypto");
const { addMessage } = require("../data/messages");
const { LIMITS, SITE_URL } = require("../config");
const { sign, safeEqual } = require("../auth");
const { oneLine, cleanText, EMAIL_PATTERN } = require("../text");

const contact_limits = LIMITS.contact;
const router = express.Router();

const contact_hits = new Map(),
  contact_seen = new Map();
let contact_day = { date: "", count: 0 };

router.get("/api/contact-token", (req, res) => {
  // signed timestamp: proves the form was actually shown a moment ago
  const timestamp = Date.now();
  res
    .set("Cache-Control", "no-store")
    .json({ token: timestamp + "." + sign("contact." + timestamp) });
});

router.post(
  "/api/contact",
  express.json({ limit: LIMITS.body.contact }),
  async (req, res, next) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {},
        ip = req.ip,
        now = Date.now();
      // 1. only from this site's own pages
      const origin = req.get("origin");
      if (origin) {
        let allowed = false;
        try {
          const origin_host = new URL(origin).host;
          allowed =
            origin_host === req.get("host") ||
            (SITE_URL && origin_host === new URL(SITE_URL).host);
        } catch (error) {}
        if (!allowed) return res.status(403).json({ error: "forbidden" });
      }
      // 2. honeypot: a field humans never see. Bots fill it in; they get a fake "sent".
      if (body.website) return res.json({ ok: true });
      // 3. timing: the form must have been open for at least 3 seconds (and not days)
      const [timestamp, signature] = String(body.token || "").split(".");
      if (
        !timestamp ||
        !signature ||
        !safeEqual(sign("contact." + timestamp), signature) ||
        now - +timestamp < contact_limits.minFormMs ||
        now - +timestamp > contact_limits.maxFormMs
      )
        return res.status(400).json({ error: "wait" });
      // 4. rate limits: per visitor per hour, and per day in total
      const recent_hits = (contact_hits.get(ip) || []).filter(
        (time) => now - time < 3600e3,
      );
      if (recent_hits.length >= contact_limits.perHour)
        return res.status(429).json({ error: "limit" });
      const day = new Date(now).toISOString().slice(0, 10);
      if (contact_day.date !== day) contact_day = { date: day, count: 0 };
      if (contact_day.count >= contact_limits.perDay)
        return res.status(429).json({ error: "limit" });
      // 5. content
      const name = oneLine(body.name, contact_limits.maxLength.name),
        email = oneLine(body.email, contact_limits.maxLength.email),
        message = cleanText(body.message, contact_limits.maxLength.message);
      if (
        !name ||
        !EMAIL_PATTERN.test(email) ||
        message.length < contact_limits.minMessage
      )
        return res.status(400).json({ error: "invalid" });
      if (
        (message.match(/https?:\/\/|www\./gi) || []).length >
        contact_limits.maxLinks
      )
        return res.status(400).json({ error: "links" });
      const fingerprint = crypto
        .createHash("sha256")
        .update(ip + "|" + message)
        .digest("hex"); // same text twice in a short while = double click
      if (contact_seen.get(fingerprint) > now - contact_limits.duplicateMs)
        return res.json({ ok: true });
      await addMessage(name, email, message);
      recent_hits.push(now);
      contact_hits.set(ip, recent_hits);
      contact_day.count++;
      contact_seen.set(fingerprint, now);
      if (contact_seen.size > contact_limits.rememberMax)
        for (const [key, time] of contact_seen)
          if (time < now - contact_limits.duplicateMs) contact_seen.delete(key);
      res.json({ ok: true });
    } catch (error) {
      console.error("Contact form error:", error.message);
      res.status(500).json({ error: "send_failed" });
    }
  },
);

module.exports = router;
