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
// One unique page address per portfolio item: the "slug" field, or made from the title.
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
