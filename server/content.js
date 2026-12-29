// The site's content: what is saved in the database, topped up with anything new in data.js.
const { loadContent, createContent } = require("./data/content");
const { SEED, fillMissing } = require("./seed");

// Saved portfolio items that predate a field get the default from the item with the same title in data.js
// (this is how older saved content picks up new fields such as externalUrl or linkUrl).
function topUpItems(D) {
  const seed = (SEED.portfolio && SEED.portfolio.items) || [],
    items = (D.portfolio && D.portfolio.items) || [];
  const same = (a, b) =>
    String(a.title || "")
      .trim()
      .toLowerCase() ===
    String(b.title || "")
      .trim()
      .toLowerCase();
  items.forEach((it) => {
    const d = seed.find((x) => same(x, it));
    if (d) fillMissing(it, d);
  });
  return D;
}

// Content saved before there could be several quotes has just one, directly in D.quote: make it the
// first in the list. (Must happen before the top-up, or the list would come from data.js instead.)
function quoteList(D) {
  const q = D.quote;
  if (q && !q.items)
    D.quote = {
      items: q.text ? [{ text: q.text, author: q.author || "" }] : [],
    };
  return D;
}

async function getContent() {
  return topUpItems(fillMissing(quoteList(await loadContent()), SEED));
}

// First run: start with the content from public/js/data.js.
async function seedContent() {
  if (await loadContent()) return;
  await createContent(SEED);
  console.log("Seeded content from public/js/data.js");
}

module.exports = { getContent, seedContent };
