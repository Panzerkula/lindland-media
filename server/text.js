// Small text helpers shared by the routes and the page renderer.
const escapeHtml = (text) =>
  String(text == null ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

// Shorten to about max_length characters, at a word boundary.
const shorten = (text, max_length) => {
  text = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max_length
    ? text.slice(0, max_length - 1).replace(/\s+\S*$/, "") + "..."
    : text;
};

// Web-address-friendly version of a title ("Grafisk design" -> "grafisk-design").
const slugify = (text) =>
  String(text || "")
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
  const used_slugs = {};
  return items.map((item) => {
    const base = slugify(item.slug || item.title) || "prosjekt";
    let slug = base,
      number = 2;
    while (used_slugs[slug]) slug = base + "-" + number++;
    used_slugs[slug] = 1;
    return slug;
  });
}

// The cards on a project page that have a page of their own. (cardsOf() in public/js/site/slugs.js does the same.)
const cardsOf = (item) =>
  item && item.galleryStyle === "cards"
    ? (item.gallery || []).filter((card) => card && card.image)
    : [];

// Visitor input from the contact form.
const oneLine = (text, max_length) =>
  String(text == null ? "" : text)
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max_length);
const cleanText = (text, max_length) =>
  String(text == null ? "" : text)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max_length);
const EMAIL_PATTERN = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]{2,}$/;

module.exports = {
  escapeHtml,
  shorten,
  slugify,
  slugsOf,
  cardsOf,
  oneLine,
  cleanText,
  EMAIL_PATTERN,
};
