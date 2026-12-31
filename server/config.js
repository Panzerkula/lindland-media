// Settings and limits for the server. Secrets come from environment variables (Render, or a local .env);
// the numbers below are the knobs: change them here, not inside the code that uses them.
const crypto = require("crypto");
const path = require("path");

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  console.error("ADMIN_PASSWORD environment variable is required.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL environment variable is required.");
  process.exit(1);
}

if (!process.env.SESSION_SECRET)
  console.warn(
    "SESSION_SECRET is not set: using a random one, so everyone is logged out whenever the server restarts.",
  );

const ROOT = path.join(__dirname, "..");

module.exports = {
  PORT: process.env.PORT || 3000,
  ADMIN_PASSWORD,
  // Signs the login cookie and the public contact-form token. Never derive it from ADMIN_PASSWORD:
  // anyone could then test password guesses against a contact token without touching the login page.
  SECRET: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
  // The public address, e.g. https://www.lindlandmedia.no (used in links, the sitemap and the contact form's origin check).
  SITE_URL: process.env.SITE_URL || "",
  DATABASE: {
    connectionString: process.env.DATABASE_URL,
    ssl:
      process.env.DATABASE_SSL === "false"
        ? false
        : { rejectUnauthorized: false },
  },
  PATHS: {
    public: path.join(ROOT, "public"),
    seed: path.join(ROOT, "public", "js", "data.js"), // the default content
    indexHtml: path.join(ROOT, "public", "index.html"),
  },
  SITE_NAME: "Lindland Media", // used only if the saved content has no name

  LIMITS: {
    sessionDays: 7,
    login: { attempts: 10, windowMs: 15 * 60e3 }, // per IP
    password: { min: 10, max: 200 },
    body: { small: "1kb", auth: "5kb", contact: "10kb", content: "1mb" }, // JSON request sizes
    media: {
      maxBytes: "6mb",
      types: ["image/jpeg", "image/png", "image/webp", "image/gif"],
    },
    // Smaller versions of photos (see server/photos.js). The widths are the same as in public/js/site/photos.js.
    photo: {
      types: ["image/jpeg", "image/png", "image/webp"], // (not GIF: it would stop moving)
      versions: [
        { width: 480, quality: 82 },
        { width: 800, quality: 82 },
        { width: 1200, quality: 84 },
        { width: 1600, quality: 90 }, // the photo viewer
      ],
      worthIt: 0.8, // a version is only kept if it is smaller than this part of the uploaded file
    },
    // Short banner videos (front page only). They are stored in the database like photos, so keep them small.
    video: {
      maxBytes: "25mb",
      types: ["video/mp4", "video/webm"],
      ext: { "video/mp4": ".mp4", "video/webm": ".webm" },
    },
    listSize: 300, // messages and library images shown in the editor
    contact: {
      perHour: 5, // per visitor
      perDay: 40, // in total
      minFormMs: 3000, // the form must have been open this long ...
      maxFormMs: 2 * 3600e3, // ... but not longer than this
      duplicateMs: 600e3, // the same text twice within this = a double click
      rememberMax: 500,
      maxLinks: 2,
      maxLength: { name: 100, email: 200, message: 5000 },
      minMessage: 10,
    },
  },
};
