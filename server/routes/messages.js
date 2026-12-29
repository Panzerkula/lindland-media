// The inbox: messages sent through the contact form (editors only).
const express = require("express");
const messages = require("../data/messages");
const { LIMITS } = require("../config");
const { requireAuth } = require("../auth");

const router = express.Router();

router.get("/api/messages", requireAuth, async (req, res, next) => {
  try {
    const list = await messages.listMessages(LIMITS.listSize);
    res.set("Cache-Control", "no-store").json({
      unread: list.filter((message) => !message.is_read).length,
      messages: list,
    });
  } catch (error) {
    next(error);
  }
});
router.put(
  "/api/messages/:id",
  requireAuth,
  express.json({ limit: LIMITS.body.small }),
  async (req, res, next) => {
    try {
      if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
      await messages.setRead(req.params.id, !!(req.body && req.body.read));
      res.json({ ok: true });
    } catch (error) {
      next(error);
    }
  },
);

router.delete("/api/messages/:id", requireAuth, async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.sendStatus(404);
    await messages.deleteMessage(req.params.id);
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
