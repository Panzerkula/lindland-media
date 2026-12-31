// The public pages: the app shell with the right title/description/preview image filled in
// (for search engines and link previews), plus sitemap, robots.txt and the favicon address.
const express = require("express");
const fs = require("fs");
const { getContent } = require("./content");
const { SITE_URL, SITE_NAME, PATHS } = require("./config");
const { escapeHtml, shorten, slugsOf, cardsOf } = require("./text");

const INDEX_HTML = fs.readFileSync(PATHS.indexHtml, "utf8");
const router = express.Router();

const baseUrl = (req) =>
  (SITE_URL || req.protocol + "://" + req.get("host")).replace(/\/+$/, "");
const absUrl = (req, url) =>
  !url
    ? ""
    : /^https?:\/\//i.test(url)
      ? url
      : baseUrl(req) + (url.charAt(0) === "/" ? "" : "/") + url;

// For search results, when the banner has no text: the "About me" text, from the first real paragraph
// (so not a short greeting or name).
function aboutText(content) {
  const paragraphs = (content.about && content.about.paragraphs) || [];
  return paragraphs
    .slice(
      Math.max(
        paragraphs.findIndex((paragraph) => String(paragraph).length > 60),
        0,
      ),
    )
    .join(" ");
}
function pageMeta(content, id, slug, card_slug) {
  // -> { title, description, image, status }
  const brand = content.brand || {},
    seo = content.seo || {}, // wording for search results and link previews (editable in the editor)
    name = brand.name || SITE_NAME;
  // Page titles use the same words as the menu.
  const label = (page_id) =>
    ((content.nav || []).find((entry) => entry.id === page_id) || {}).label ||
    page_id;
  const categories = (content.services && content.services.items) || [],
    items = (content.portfolio && content.portfolio.items) || [];
  // Link previews need a photo, so the banner's still image, or the first banner entry that is not a video.
  const hero =
    (content.hero || {}).stillImage ||
    [(content.hero || {}).image]
      .concat(
        ((content.hero || {}).images || []).map(
          (slide) => slide && slide.image,
        ),
      )
      .find((url) => url && !/\.(mp4|webm)(\?|#|$)|^data:video\//i.test(url)) ||
    "";
  const logo = brand.logoLight || brand.logoDark || "";
  const catImage = (item, index) => {
    const title = String(item.title || "")
      .trim()
      .toLowerCase();
    const category =
      categories.find(
        (candidate) =>
          String(candidate.title || "")
            .trim()
            .toLowerCase() === title,
      ) || categories[index];
    return (category && category.image) || item.image || "";
  };
  if (id === "404")
    return {
      title: seo.notFoundTitle + " - " + name,
      description: (content.ui || {}).notFoundText || "",
      image: "",
      status: 404,
    };
  if (id === "portefolje" && slug) {
    const index = slugsOf(items).indexOf(slug);
    if (index < 0)
      return {
        title: seo.notFoundTitle + " - " + name,
        description: "",
        image: hero || logo,
        status: 404,
      };
    const item = items[index];
    if (card_slug) {
      const cards = cardsOf(item),
        card = cards[slugsOf(cards).indexOf(card_slug)];
      return card
        ? {
            title: (card.title || item.title) + " - " + name,
            description: shorten(card.body || card.caption, 200),
            image:
              (item.cardPages !== "photos" && card.pageImage) || card.image,
            status: 200,
          }
        : {
            title: seo.notFoundTitle + " - " + name,
            description: "",
            image: hero || logo,
            status: 404,
          };
    }
    return {
      title: item.title + " - " + name,
      description: shorten(item.body || item.text, 200),
      image:
        item.image ||
        (item.gallery && item.gallery[0] && item.gallery[0].image) ||
        catImage(item, index) ||
        hero,
      status: 200,
    };
  }
  if (id === "portefolje")
    return {
      title: label("portefolje") + " - " + name,
      description: shorten(
        (content.portfolio && content.portfolio.intro) ||
          items.map((item) => item.title).join(", "),
        200,
      ),
      image: catImage(items[0] || {}, 0) || hero,
      status: 200,
    };
  if (id === "kontakt")
    return {
      title: label("kontakt") + " - " + name,
      description: shorten(
        seo.contactIntro +
          " " +
          name +
          (content.contact && content.contact.email
            ? " - " + content.contact.email
            : "") +
          (content.contact && content.contact.phone
            ? ", " + content.contact.phone
            : ""),
        200,
      ),
      image: hero || logo,
      status: 200,
    };
  return {
    title: name + (brand.tagline ? " - " + brand.tagline : ""),
    description: shorten(
      (content.hero && content.hero.text) || aboutText(content),
      200,
    ),
    image: hero || logo,
    status: 200,
  };
}

function iconTags(req, brand) {
  const light_icon = (brand && brand.faviconLight) || "",
    dark_icon = (brand && brand.faviconDark) || "";
  const tag = (url, media) =>
    '<link rel="icon" href="' +
    escapeHtml(absUrl(req, url)) +
    '"' +
    (media ? ' media="(prefers-color-scheme: dark)"' : "") +
    ">";
  if (light_icon && dark_icon) return [tag(light_icon), tag(dark_icon, true)];
  return light_icon || dark_icon ? [tag(light_icon || dark_icon)] : [];
}

async function sendPage(req, res, next, id, slug, card_slug) {
  try {
    const content = await getContent(),
      meta = pageMeta(content, id, slug, card_slug);
    const url =
      baseUrl(req) +
      (id === "hjem"
        ? "/"
        : "/" +
          [id, slug, card_slug]
            .filter(Boolean)
            .map(encodeURIComponent)
            .join("/"));
    const image_url = absUrl(req, meta.image);
    const tags = [
      ...iconTags(req, content.brand),
      meta.description &&
        '<meta name="description" content="' +
          escapeHtml(meta.description) +
          '">',
      meta.status === 200 &&
        '<link rel="canonical" href="' + escapeHtml(url) + '">',
      '<meta property="og:type" content="website">',
      '<meta property="og:locale" content="' +
        escapeHtml((content.seo || {}).locale) +
        '">',
      '<meta property="og:site_name" content="' +
        escapeHtml((content.brand && content.brand.name) || "") +
        '">',
      '<meta property="og:title" content="' + escapeHtml(meta.title) + '">',
      meta.description &&
        '<meta property="og:description" content="' +
          escapeHtml(meta.description) +
          '">',
      meta.status === 200 &&
        '<meta property="og:url" content="' + escapeHtml(url) + '">',
      image_url &&
        '<meta property="og:image" content="' + escapeHtml(image_url) + '">',
      '<meta name="twitter:card" content="' +
        (image_url ? "summary_large_image" : "summary") +
        '">',
    ]
      .filter(Boolean)
      .join("\n");
    const html = INDEX_HTML.replace(/<link\s[^>]*\brel="icon"[^>]*>\s*/g, "") // the file ships with default icons; the saved ones replace them
      .replace(
        /<title>[\s\S]*?<\/title>/,
        () => "<title>" + escapeHtml(meta.title) + "</title>",
      )
      .replace("</head>", () => tags + "\n</head>")
      .replace(
        '<main id="app"></main>',
        () =>
          '<main id="app"><noscript><h1>' +
          escapeHtml(meta.title) +
          "</h1><p>" +
          escapeHtml(meta.description) +
          "</p></noscript></main>",
      );
    res
      .status(meta.status)
      .set({
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      })
      .send(html);
  } catch (error) {
    next(error);
  }
}
router.get("/", (req, res, next) => sendPage(req, res, next, "hjem"));
router.get("/portefolje", (req, res, next) =>
  sendPage(req, res, next, "portefolje"),
);
// A project with an external address has no page of its own: send visitors there.
const externalUrl = (item) =>
  /^https?:\/\//i.test(String((item && item.externalUrl) || "").trim())
    ? item.externalUrl.trim()
    : "";
router.get("/portefolje/:slug", async (req, res, next) => {
  try {
    const items = ((await getContent()).portfolio || {}).items || [];
    const target = externalUrl(items[slugsOf(items).indexOf(req.params.slug)]);
    if (target) return res.redirect(302, target);
    sendPage(req, res, next, "portefolje", req.params.slug);
  } catch (error) {
    next(error);
  }
});
// A card on a project page (photo style "Cards") has its own page.
router.get("/portefolje/:slug/:card", async (req, res, next) => {
  try {
    const items = ((await getContent()).portfolio || {}).items || [];
    const target = externalUrl(items[slugsOf(items).indexOf(req.params.slug)]);
    if (target) return res.redirect(302, target);
    sendPage(req, res, next, "portefolje", req.params.slug, req.params.card);
  } catch (error) {
    next(error);
  }
});
router.get("/kontakt", (req, res, next) => sendPage(req, res, next, "kontakt"));
router.get(["/hjem", "/blogg", "/index.html"], (req, res) =>
  res.redirect(301, "/"),
);

router.get("/favicon.ico", async (req, res, next) => {
  try {
    const brand = (await getContent()).brand || {},
      icon = brand.faviconLight || brand.faviconDark;
    icon ? res.redirect(302, icon) : res.sendStatus(404);
  } catch (error) {
    next(error);
  }
});

router.get("/robots.txt", (req, res) =>
  res
    .type("text/plain")
    .send(
      "User-agent: *\nDisallow: /admin\nDisallow: /api/\n\nSitemap: " +
        baseUrl(req) +
        "/sitemap.xml\n",
    ),
);
router.get("/sitemap.xml", async (req, res, next) => {
  try {
    const content = await getContent(),
      base = baseUrl(req);
    const items = (content.portfolio && content.portfolio.items) || [];
    const urls = [
      "/",
      "/portefolje",
      ...slugsOf(items).flatMap((slug, index) =>
        externalUrl(items[index])
          ? []
          : [
              "/portefolje/" + slug,
              ...slugsOf(cardsOf(items[index])).map(
                (card_slug) => "/portefolje/" + slug + "/" + card_slug,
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
            .map(
              (path) =>
                "  <url><loc>" + escapeHtml(base + path) + "</loc></url>",
            )
            .join("\n") +
          "\n</urlset>\n",
      );
  } catch (error) {
    next(error);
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

module.exports = { pages: router, notFound };
