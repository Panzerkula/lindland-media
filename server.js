// Lindland Media – tiny CMS server: serves the site, stores content + images in Postgres.
// The pieces live in server/ (settings in server/config.js, one file per group of routes in server/routes/,
// one file per database table in server/data/).
const express = require("express");
const { PORT, PATHS } = require("./server/config");
const { createTables } = require("./server/db");
const { seedContent } = require("./server/content");
const { dummyHash } = require("./server/auth");
const { pages, notFound } = require("./server/pages");
const { queueUnfinished } = require("./server/photos");

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "frame-ancestors 'self'",
    "X-Frame-Options": "SAMEORIGIN",
  });
  next();
});

app.get("/healthz", (req, res) => res.send("ok"));

app.use(require("./server/routes/auth"));
app.use(require("./server/routes/content"));
app.use(require("./server/routes/media"));
app.use(require("./server/routes/contact"));
app.use(require("./server/routes/messages"));
app.use(pages);

app.use(express.static(PATHS.public, { extensions: ["html"] }));
app.use(notFound);

app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(err.status || 500)
    .json({ error: err.status === 413 ? "File too large" : "Server error" });
});

createTables()
  .then(seedContent)
  .then(dummyHash)
  .then(() => app.listen(PORT, () => console.log("Listening on " + PORT)))
  .then(queueUnfinished)
  .catch((error) => {
    console.error("Startup failed:", error);
    process.exit(1);
  });
