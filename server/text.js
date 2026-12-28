// Small text helpers shared by the routes and the page renderer.
const escHtml = (t) =>
  String(t == null ? "" : t)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Shorten to about n characters, at a word boundary.
const clip = (t, n) => {
  t = String(t || "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t;
};

// Web-address-friendly version of a title ("Grafisk design" -> "grafisk-design").
const slugify = (t) =>
  String(t || "")
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// One unique page address per portfolio item. (public/js/site/slugs.js does the same in the browser: keep them in step.)
function slugsOf(items) {
  const seen = {};
  return items.map((it) => {
    const base = slugify(it.slug || it.title) || "prosjekt";
    let s = base,
      k = 2;
    while (seen[s]) s = base + "-" + k++;
    seen[s] = 1;
    return s;
  });
}

// The cards on a project page that have a page of their own. (cardsOf() in public/js/site/slugs.js does the same.)
const cardsOf = (it) =>
  it && it.galleryStyle === "cards"
    ? (it.gallery || []).filter((x) => x && x.image)
    : [];

// Visitor input from the contact form.
const oneLine = (t, n) =>
  String(t == null ? "" : t)
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, n);
const cleanText = (t, n) =>
  String(t == null ? "" : t)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, n);
const EMAIL_RE = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]{2,}$/;

module.exports = {
  escHtml,
  clip,
  slugify,
  slugsOf,
  cardsOf,
  oneLine,
  cleanText,
  EMAIL_RE,
};
