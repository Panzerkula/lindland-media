// The three pages (home, portfolio, contact) and the project pages. Each returns HTML.
import { D, fromHome } from "./state.js";
import { esc, cssUrl, link, isMobile } from "./dom.js";
import { slugs, cardsOf, findCard } from "./slugs.js";
import {
  card,
  portfolioLink,
  section,
  heroImages,
  heroStill,
  videoHtml,
  isExternal,
  isVideo,
} from "./templates.js";

// The picture on a project card. With a separate light or dark mode version, both are in the page
// and the stylesheet shows the one that fits (the browser only downloads the one that is shown).
function cardImage(x, alt) {
  var light = x.imageLight || x.image,
    dark = x.imageDark || x.image;
  var img = function (src, cls) {
    return (
      "<img" +
      (cls ? ' class="' + cls + '"' : "") +
      ' src="' +
      esc(src) +
      '" alt="' +
      esc(alt) +
      '" loading="lazy">'
    );
  };
  return light === dark
    ? img(light)
    : img(light, "only-light") + img(dark, "only-dark");
}

// Page text from the editor: a blank line starts a new paragraph.
function bodyHtml(text) {
  var paras = String(text || "")
    .split(/\n\s*\n/)
    .map(function (t) {
      return t.trim();
    })
    .filter(Boolean);
  return paras.length
    ? '<div class="pf-body">' +
        paras
          .map(function (t) {
            return "<p>" + esc(t).replace(/\n/g, "<br>") + "</p>";
          })
          .join("") +
        "</div>"
    : "";
}

// Photos in tidy rows; a click opens them in the photo viewer. cls = extra class names.
function galleryHtml(photos, alt, cls) {
  return (
    '<div class="pf-gallery' +
    (cls || "") +
    '">' +
    photos
      .map(function (x) {
        return (
          '<figure tabindex="0" role="button" aria-label="' +
          esc(D.ui.photoOpen + (x.caption ? ": " + x.caption : "")) +
          '"><img src="' +
          esc(x.image) +
          '" alt="' +
          esc(x.caption || alt) +
          '" loading="lazy">' +
          (x.caption ? "<figcaption>" + esc(x.caption) + "</figcaption>" : "") +
          "</figure>"
        );
      })
      .join("") +
    "</div>"
  );
}
// The photos on a card's page (when the project's card pages are "Text, then photos").
function cardPhotosHtml(x, title) {
  var photos = (x.photos || []).filter(function (f) {
    return f && f.image;
  });
  // The card's own picture comes first, unless it is switched off (but never leave the page without any).
  if (x.ownPhoto !== "no" || !photos.length)
    photos = [{ image: x.image, caption: "" }].concat(photos);
  return galleryHtml(photos, title, photos.length > 1 ? " big" : " one");
}

// The page of one card on a project page: picture, text, and buttons to the project's website and code.
// With several photos per card, the text comes first and the photos below it.
function cardView(found) {
  var p = D.portfolio,
    x = found.card,
    title = x.title || x.caption || found.project.title;
  var many = found.project.cardPages === "photos",
    text = bodyHtml(x.body || (x.title ? x.caption : ""));
  // The back link names the project page, with the same arrow as the other back links.
  var arrow = /^[^\p{L}\p{N}]*/u.exec(p.backLabel || "← ")[0];
  return section(
    "",
    '<a class="back" href="/portefolje/' +
      esc(found.projectSlug) +
      '">' +
      esc(arrow + found.project.title) +
      '</a><h1 class="page">' +
      esc(title) +
      "</h1>" +
      // Its own picture is as wide as the page; the card's picture (often a logo) sits in a box. Neither is cut off.
      (many
        ? text + cardPhotosHtml(x, title)
        : x.pageImage
          ? '<img class="pf-cover full" src="' +
            esc(x.pageImage) +
            '" alt="' +
            esc(title) +
            '">'
          : '<div class="pf-cover whole">' + cardImage(x, title) + "</div>") +
      (many ? "" : text) +
      (isExternal(x.link) || isExternal(x.repoUrl)
        ? '<div class="pf-actions">' +
          (isExternal(x.link)
            ? '<a class="btn" href="' +
              esc(x.link.trim()) +
              '" target="_blank" rel="noopener">' +
              esc(x.visitLabel || p.visitLabel || "Besøk nettsiden") +
              "</a>"
            : "") +
          (isExternal(x.repoUrl)
            ? '<a class="btn o" href="' +
              esc(x.repoUrl.trim()) +
              '" target="_blank" rel="noopener">' +
              esc(p.repoLabel || "GitHub >") +
              "</a>"
            : "") +
          "</div>"
        : ""),
  );
}

function projectView(slug) {
  var p = D.portfolio,
    i = slugs(p.items).indexOf(slug);
  // Back goes to the front page if the visitor came from there, otherwise to the portfolio list.
  var back = fromHome
    ? '<a class="back" href="/">' + esc(p.backLabelHome || "← Hjem") + "</a>"
    : '<a class="back" href="/portefolje">' +
      esc(p.backLabel || "← Portefølje") +
      "</a>";
  if (i < 0)
    return section(
      "",
      back +
        '<h1 class="page">' +
        esc(p.title) +
        "</h1><p>" +
        esc(p.notFound || "Fant ikke dette prosjektet.") +
        "</p>",
    );
  var it = p.items[i];
  // Old links to a project that now lives on another site go straight there.
  if (isExternal(it.externalUrl)) {
    location.replace(it.externalUrl.trim());
    return "";
  }
  var gal = (it.gallery || []).filter(function (x) {
    return x && x.image;
  });
  var cards = cardsOf(it),
    cardSlugs = slugs(cards);
  return section(
    "",
    back +
      '<h1 class="page">' +
      esc(it.title) +
      "</h1>" +
      (it.image
        ? '<img class="pf-cover" src="' +
          esc(it.image) +
          '" alt="' +
          esc(it.title) +
          '">'
        : "") +
      bodyHtml(it.body) +
      (it.videos || [])
        .map(function (v) {
          return videoHtml(v && v.url);
        })
        .join("") +
      (cards.length
        ? '<div class="grid pf-cards' +
          (it.cardPages === "photos" ? " fill" : "") +
          '">' +
          cards
            .map(function (x, n) {
              return (
                '<a class="card link" href="/portefolje/' +
                esc(slug + "/" + cardSlugs[n]) +
                '">' +
                cardImage(x, x.title || x.caption || it.title) +
                '<div class="t">' +
                (x.title ? "<h3>" + esc(x.title) + "</h3>" : "") +
                (x.caption ? "<p>" + esc(x.caption) + "</p>" : "") +
                "</div></a>"
              );
            })
            .join("") +
          "</div>"
        : gal.length
          ? galleryHtml(gal, it.title)
          : "") +
      // The buttons sit side by side; the contact button always comes last.
      '<div class="pf-actions">' +
      (isExternal(it.linkUrl)
        ? '<a class="btn ' +
          (/(?:youtube\.com|youtu\.be)\//i.test(it.linkUrl) ? "yt" : "o") +
          '" href="' +
          esc(it.linkUrl.trim()) +
          '" target="_blank" rel="noopener">' +
          esc(it.linkLabel || it.linkUrl) +
          "</a>"
        : "") +
      '<a class="btn" href="' +
      esc(link(D.about.cta.href)) +
      '">' +
      esc(D.about.cta.label) +
      "</a></div>",
  );
}

// Shown on addresses that don't exist (the server sends the same title, with status 404).
export function notFoundView() {
  return section(
    "",
    '<h1 class="page">' +
      esc(D.seo.notFoundTitle) +
      "</h1><p>" +
      esc(D.ui.notFoundText) +
      '</p><a class="btn" href="/">' +
      esc(D.portfolio.backLabelHome || "← Hjem") +
      "</a>",
  );
}

export var views = {
  hjem: function () {
    var h = D.hero,
      imgs = heroImages(h, isMobile()), // phones get each slide's mobile version, where it has one
      a = D.about,
      s = D.services,
      quotes = D.quote.items.filter(function (q) {
        return q.text;
      });
    return (
      '<div class="w"><div class="hero' +
      (imgs.length ? " has-img" : "") +
      '">' +
      (imgs.length
        ? '<div class="hero-clip"><div class="hero-bg" data-src="' +
          esc(imgs[0]) +
          '" data-still="' +
          esc(heroStill(h, isMobile())) +
          '" data-interval="' +
          esc(h.interval) +
          '" style="--zoom:' +
          // each photo drifts in slowly for as long as it is shown (plus the fade out)
          ((parseFloat(h.interval) >= 2
            ? Math.min(parseFloat(h.interval), 60)
            : 5) +
            1.5) +
          's"><div class="hero-still"></div>' +
          imgs
            .map(function (u, i) {
              // A video plays muted and on a loop, like a moving photo.
              return isVideo(u)
                ? '<div class="hero-slide vid' +
                    (i ? "" : " on") +
                    '" data-src="' +
                    esc(u) +
                    '"><video src="' +
                    esc(u) +
                    '" muted loop playsinline preload="' +
                    (i ? "metadata" : "auto") +
                    '" aria-hidden="true"></video></div>'
                : '<div class="hero-slide' +
                    (i ? "" : " on init") +
                    '" data-src="' +
                    esc(u) +
                    '" style="--hero-img:' +
                    esc(cssUrl(u)) +
                    '"></div>';
            })
            .join("") +
          "</div></div>"
        : "") +
      '<div class="cap"><h1>' +
      esc(h.title) +
      "</h1><p>" +
      esc(h.text) +
      '</p><a class="btn" href="' +
      esc(link(h.cta.href)) +
      '">' +
      esc(h.cta.label) +
      "</a></div></div></div>" +
      section(
        "",
        '<div class="two">' +
          (a.image
            ? '<div class="ph photo"><img src="' +
              esc(a.image) +
              '" alt="' +
              esc(a.imageAlt) +
              '"></div>'
            : '<div class="ph">' + esc(a.imageAlt) + "</div>") +
          '<div class="x"><h2>' +
          esc(a.title) +
          "</h2>" +
          a.paragraphs
            .map(function (p) {
              return "<p>" + esc(p) + "</p>";
            })
            .join("") +
          '<a class="btn" href="' +
          esc(link(a.cta.href)) +
          '">' +
          esc(a.cta.label) +
          "</a></div></div>",
      ) +
      section(
        "",
        "<h2>" +
          esc(s.title) +
          '</h2><div class="grid">' +
          s.items
            .map(function (i, n) {
              return card(
                {
                  title: i.title,
                  text: i.text,
                  image: i.image,
                  color: i.color,
                  href: portfolioLink(i, n),
                },
                "",
                true,
              );
            })
            .join("") +
          "</div>",
      ) +
      (quotes.length
        ? section(
            "",
            '<div class="quotes">' +
              quotes
                .map(function (q) {
                  return (
                    "<blockquote>“" +
                    esc(q.text) +
                    "”" +
                    (q.author ? "<br><b>– " + esc(q.author) + "</b>" : "") +
                    "</blockquote>"
                  );
                })
                .join("") +
              "</div>",
          )
        : "")
    );
  },
  portefolje: function (slug) {
    var p = D.portfolio;
    if (slug) {
      var found = findCard(p.items, slug);
      return found && !isExternal(found.project.externalUrl)
        ? cardView(found)
        : projectView(slug);
    }
    var ss = slugs(p.items),
      cats = D.services.items;
    // The portfolio cards mirror the front-page categories: same title (or same position) = same photo.
    var catImage = function (i, n) {
      var c =
        cats.filter(function (x) {
          return (
            String(x.title).trim().toLowerCase() ===
            String(i.title).trim().toLowerCase()
          );
        })[0] || cats[n];
      return (c && c.image) || i.image;
    };
    return section(
      "",
      '<h1 class="page">' +
        esc(p.title) +
        '</h1><p style="color:var(--mute)">' +
        esc(p.intro) +
        '</p><div class="grid">' +
        p.items
          .map(function (i, n) {
            return card(
              {
                title: i.title,
                text: i.text,
                image: catImage(i, n),
                color: i.color,
                href: isExternal(i.externalUrl)
                  ? i.externalUrl.trim()
                  : "/portefolje/" + ss[n],
              },
              "",
              true,
            );
          })
          .join("") +
        "</div>",
    );
  },
  kontakt: function () {
    var c = D.contact,
      f = c.form;
    return section(
      "",
      '<div class="two"><div class="x"><h1 class="page">' +
        esc(c.title) +
        "</h1><p>" +
        esc(c.phoneLabel) +
        ': <a class="l" href="tel:' +
        esc(c.phone.replace(/\s/g, "")) +
        '">' +
        esc(c.phone) +
        "</a><br>" +
        esc(c.mailLabel) +
        ': <a class="l" href="mailto:' +
        esc(c.email) +
        '">' +
        esc(c.email) +
        "</a><br>" +
        c.links
          .map(function (l) {
            return (
              '<a class="l" href="' +
              esc(link(l.href)) +
              '">' +
              esc(l.label) +
              "</a>"
            );
          })
          .join(" · ") +
        "</p></div>" +
        '<div class="x"><label>' +
        esc(f.name) +
        '<input id="cn"></label><label>' +
        esc(f.email) +
        '<input id="ce" type="email" autocomplete="email"></label>' +
        '<div class="hp" aria-hidden="true"><label>' +
        esc(D.ui.honeypotLabel) +
        '<input id="ch" tabindex="-1" autocomplete="off"></label></div>' +
        "<label>" +
        esc(f.message) +
        '<textarea id="cm" rows="4"></textarea></label>' +
        '<button class="btn" id="cs" style="border:0;cursor:pointer">' +
        esc(f.submit) +
        '</button><p id="cx" style="color:var(--acc)"></p></div></div>',
    );
  },
};
