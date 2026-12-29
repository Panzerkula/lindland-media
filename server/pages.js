// The public pages: the app shell with the right title/description/preview image filled in
// (for search engines and link previews), plus sitemap, robots.txt and the favicon address.
const express = require("express");
const fs = require("fs");
const { getContent } = require("./content");
const { SITE_URL, SITE_NAME, PATHS } = require("./config");
const { escHtml, clip, slugsOf, cardsOf } = require("./text");

const INDEX_HTML = fs.readFileSync(PATHS.indexHtml, "utf8");
const r = express.Router();

const baseUrl = (req) =>
  (SITE_URL || req.protocol + "://" + req.get("host")).replace(/\/+$/, "");
const absUrl = (req, u) =>
  !u
    ? ""
    : /^https?:\/\//i.test(u)
      ? u
      : baseUrl(req) + (u.charAt(0) === "/" ? "" : "/") + u;

function pageMeta(D, id, slug, cardSlug) {
  // -> { title, desc, image, status }
  const brand = D.brand || {},
    T = D.seo || {}, // wording for search results and link previews (editable in the editor)
    name = brand.name || SITE_NAME;
  // Page titles use the same words as the menu.
  const label = (pageId) =>
    ((D.nav || []).find((n) => n.id === pageId) || {}).label || pageId;
  const cats = (D.services && D.services.items) || [],
    items = (D.portfolio && D.portfolio.items) || [];
  // Link previews need a photo, so the first banner entry that is not a video.
  const hero =
    [(D.hero || {}).image]
      .concat(((D.hero || {}).images || []).map((o) => o && o.image))
      .find((u) => u && !/\.(mp4|webm)(\?|#|$)|^data:video\//i.test(u)) || "";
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
  if (id === "404")
    return {
      title: T.notFoundTitle + " – " + name,
      desc: (D.ui || {}).notFoundText || "",
      image: "",
      status: 404,
    };
  if (id === "portefolje" && slug) {
    const k = slugsOf(items).indexOf(slug);
    if (k < 0)
      return {
        title: T.notFoundTitle + " – " + name,
        desc: "",
        image: hero || logo,
        status: 404,
      };
    const it = items[k];
    if (cardSlug) {
      const cards = cardsOf(it),
        c = cards[slugsOf(cards).indexOf(cardSlug)];
      return c
        ? {
            title: (c.title || it.title) + " – " + name,
            desc: clip(c.body || c.caption, 200),
            image: (it.cardPages !== "photos" && c.pageImage) || c.image,
            status: 200,
          }
        : {
            title: T.notFoundTitle + " – " + name,
            desc: "",
            image: hero || logo,
            status: 404,
          };
    }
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
      title: label("portefolje") + " – " + name,
      desc: clip(D.portfolio && D.portfolio.intro, 200),
      image: catImage(items[0] || {}, 0) || hero,
      status: 200,
    };
  if (id === "kontakt")
    return {
      title: label("kontakt") + " – " + name,
      desc: clip(
        T.contactIntro +
          " " +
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

async function sendPage(req, res, next, id, slug, cardSlug) {
  try {
    const D = await getContent(),
      m = pageMeta(D, id, slug, cardSlug);
    const url =
      baseUrl(req) +
      (id === "hjem"
        ? "/"
        : "/" +
          [id, slug, cardSlug]
            .filter(Boolean)
            .map(encodeURIComponent)
            .join("/"));
    const img = absUrl(req, m.image);
    const tags = [
      ...iconTags(req, D.brand),
      m.desc && '<meta name="description" content="' + escHtml(m.desc) + '">',
      m.status === 200 && '<link rel="canonical" href="' + escHtml(url) + '">',
      '<meta property="og:type" content="website">',
      '<meta property="og:locale" content="' +
        escHtml((D.seo || {}).locale) +
        '">',
      '<meta property="og:site_name" content="' +
        escHtml((D.brand && D.brand.name) || "") +
        '">',
      '<meta property="og:title" content="' + escHtml(m.title) + '">',
      m.desc &&
        '<meta property="og:description" content="' + escHtml(m.desc) + '">',
      m.status === 200 &&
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
r.get("/", (req, res, next) => sendPage(req, res, next, "hjem"));
r.get("/portefolje", (req, res, next) =>
  sendPage(req, res, next, "portefolje"),
);
// A project with an external address has no page of its own: send visitors there.
const externalUrl = (it) =>
  /^https?:\/\//i.test(String((it && it.externalUrl) || "").trim())
    ? it.externalUrl.trim()
    : "";
r.get("/portefolje/:slug", async (req, res, next) => {
  try {
    const items = ((await getContent()).portfolio || {}).items || [];
    const to = externalUrl(items[slugsOf(items).indexOf(req.params.slug)]);
    if (to) return res.redirect(302, to);
    sendPage(req, res, next, "portefolje", req.params.slug);
  } catch (e) {
    next(e);
  }
});
// A card on a project page (photo style "Cards") has its own page.
r.get("/portefolje/:slug/:card", async (req, res, next) => {
  try {
    const items = ((await getContent()).portfolio || {}).items || [];
    const to = externalUrl(items[slugsOf(items).indexOf(req.params.slug)]);
    if (to) return res.redirect(302, to);
    sendPage(req, res, next, "portefolje", req.params.slug, req.params.card);
  } catch (e) {
    next(e);
  }
});
r.get("/kontakt", (req, res, next) => sendPage(req, res, next, "kontakt"));
r.get(["/hjem", "/blogg", "/index.html"], (req, res) => res.redirect(301, "/"));

r.get("/favicon.ico", async (req, res, next) => {
  try {
    const b = (await getContent()).brand || {},
      u = b.faviconLight || b.faviconDark;
    u ? res.redirect(302, u) : res.sendStatus(404);
  } catch (e) {
    next(e);
  }
});

r.get("/robots.txt", (req, res) =>
  res
    .type("text/plain")
    .send(
      "User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: " +
        baseUrl(req) +
        "/sitemap.xml\n",
    ),
);
r.get("/sitemap.xml", async (req, res, next) => {
  try {
    const D = await getContent(),
      b = baseUrl(req);
    const items = (D.portfolio && D.portfolio.items) || [];
    const urls = [
      "/",
      "/portefolje",
      ...slugsOf(items).flatMap((s, k) =>
        externalUrl(items[k])
          ? []
          : [
              "/portefolje/" + s,
              ...slugsOf(cardsOf(items[k])).map(
                (c) => "/portefolje/" + s + "/" + c,
              ),
            ],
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

// Addresses that don't exist: the site's own "not found" page. Missing files and API addresses get a plain 404.
const notFound = (req, res, next) => {
  if (
    !["GET", "HEAD"].includes(req.method) ||
    /^\/(api|media)(\/|$)|\.[a-z0-9]+$/i.test(req.path)
  )
    return res.sendStatus(404);
  sendPage(req, res, next, "404");
};

module.exports = { pages: r, notFound };
