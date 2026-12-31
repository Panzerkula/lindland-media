// The site's content (read by everyone, saved by logged-in editors) and the generated js/data.js.
const express = require("express");
const { saveContent } = require("../data/content");
const { listSizes } = require("../data/media");
const { getContent } = require("../content");
const { LIMITS } = require("../config");
const { requireAuth } = require("../auth");

const router = express.Router();

router.get("/api/content", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store").json(await getContent());
  } catch (error) {
    next(error);
  }
});

router.put(
  "/api/content",
  requireAuth,
  express.json({ limit: LIMITS.body.content }),
  async (req, res, next) => {
    try {
      const content = req.body;
      if (!content || typeof content !== "object" || Array.isArray(content))
        return res.status(400).json({ error: "Invalid content" });
      await saveContent(content);
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  },
);

router.get("/js/data.js", async (req, res, next) => {
  try {
    const content = JSON.stringify(await getContent(), null, 2),
      photo_sizes = {}; // of the photos on the site, so that they can be laid out before they are loaded
    (await listSizes()).forEach(({ id, width, height }) => {
      if (content.includes("/media/" + id))
        photo_sizes["/media/" + id] = [width, height];
    });
    const script =
      "// Generated from the database – edit content in /admin, not here.\nwindow.SITE_DATA = " +
      content +
      ";\nwindow.PHOTO_SIZES = " +
      JSON.stringify(photo_sizes) +
      ";\n";
    res
      .set({
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store",
      })
      .send(script);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
