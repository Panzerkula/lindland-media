// Web addresses for portfolio projects. (server/text.js does the same on the server: keep them in step.)
export function slugify(text) {
  return String(text || "")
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
export function cardsOf(project) {
  return project && project.galleryStyle === "cards"
    ? (project.gallery || []).filter(function (card) {
        return card && card.image;
      })
    : [];
}
// What an address like "webutvikling/my-project" points to: { project, projectSlug, card }, or null.
export function findCard(items, param) {
  var parts = param.split("/"),
    project = items[slugsOf(items).indexOf(parts[0])],
    cards = cardsOf(project),
    card = cards[slugsOf(cards).indexOf(parts[1])];
  return card && parts.length === 2
    ? { project: project, projectSlug: parts[0], card: card }
    : null;
}
// One unique page address per portfolio item (or per card on a project page): the "slug" field, or made from the title.
export function slugsOf(items) {
  var used_slugs = {};
  return items.map(function (item) {
    var base = slugify(item.slug || item.title) || "prosjekt",
      slug = base,
      number = 2;
    while (used_slugs[slug]) slug = base + "-" + number++;
    used_slugs[slug] = 1;
    return slug;
  });
}
