// The site's content: what is saved in the database, topped up with anything new in data.js.
const { loadContent, createContent } = require("./data/content");
const { SEED, fillMissing } = require("./seed");

// Saved portfolio items that predate a field get the default from the item with the same title in data.js
// (this is how older saved content picks up new fields such as externalUrl or linkUrl).
function topUpItems(content) {
  const seed_items = (SEED.portfolio && SEED.portfolio.items) || [],
    items = (content.portfolio && content.portfolio.items) || [];
  const sameTitle = (first, second) =>
    String(first.title || "")
      .trim()
      .toLowerCase() ===
    String(second.title || "")
      .trim()
      .toLowerCase();
  items.forEach((item) => {
    const seed_item = seed_items.find((candidate) =>
      sameTitle(candidate, item),
    );
    if (seed_item) fillMissing(item, seed_item);
  });
  return content;
}

// Content saved before there could be several quotes has just one, directly in content.quote: make it the
// first in the list. (Must happen before the top-up, or the list would come from data.js instead.)
function quoteList(content) {
  const quote = content.quote;
  if (quote && !quote.items)
    content.quote = {
      items: quote.text
        ? [{ text: quote.text, author: quote.author || "" }]
        : [],
    };
  return content;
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
