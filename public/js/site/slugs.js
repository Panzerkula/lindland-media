// Web addresses for portfolio projects. (server/text.js does the same on the server: keep them in step.)
export function slugify(t) {
  return String(t || "")
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
// The cards on a project page (photo style "Cards"). Each one has a page of its own, at /portefolje/<project>/<card>.
export function cardsOf(it) {
  return it && it.galleryStyle === "cards"
    ? (it.gallery || []).filter(function (x) {
        return x && x.image;
      })
    : [];
}
// What an address like "webutvikling/my-project" points to: { project, projectSlug, card }, or null.
export function findCard(items, param) {
  var parts = param.split("/"),
    it = items[slugs(items).indexOf(parts[0])],
    cards = cardsOf(it),
    c = cards[slugs(cards).indexOf(parts[1])];
  return c && parts.length === 2
    ? { project: it, projectSlug: parts[0], card: c }
    : null;
}
// One unique page address per portfolio item (or per card on a project page): the "slug" field, or made from the title.
export function slugs(items) {
  var seen = {};
  return items.map(function (it) {
    var base = slugify(it.slug || it.title) || "prosjekt",
      s = base,
      k = 2;
    while (seen[s]) s = base + "-" + k++;
    seen[s] = 1;
    return s;
  });
}
