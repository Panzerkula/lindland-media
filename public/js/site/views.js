// The three pages (home, portfolio, contact) and the project pages. Each returns HTML.
import { site_content, from_home } from "./state.js";
import { escapeHtml, cssUrl, link, isMobile } from "./dom.js";
import { slugsOf, cardsOf, findCard } from "./slugs.js";
import {
  card,
  portfolioLink,
  categoryPhotos,
  section,
  heroImages,
  heroStill,
  videoHtml,
  isExternal,
  isVideo,
} from "./templates.js";
import { photosInside } from "./cards.js";
import {
  photoSize,
  coverUrl,
  containUrl,
  pageWidth,
  cardWidth,
  placeHolder,
} from "./photos.js";

// The picture on a project card. With a separate light or dark mode version, both are in the page
// and the stylesheet shows the one that fits (the browser only downloads the one that is shown).
// width, height = the size of its box on this screen; fills = it fills the box (otherwise it is shown whole)
function cardImage(card_data, alt, width, height, fills) {
  var light = card_data.imageLight || card_data.image,
    dark = card_data.imageDark || card_data.image;
  var imageTag = function (src, class_name) {
    return (
      "<img" +
      (class_name ? ' class="' + class_name + '"' : "") +
      ' src="' +
      escapeHtml((fills ? coverUrl : containUrl)(src, width, height)) +
      '" alt="' +
      escapeHtml(alt) +
      '" loading="lazy">'
    );
  };
  return light === dark
    ? imageTag(light)
    : imageTag(light, "only-light") + imageTag(dark, "only-dark");
}

// Page text from the editor: a blank line starts a new paragraph.
function bodyHtml(text) {
  var paragraphs = String(text || "")
    .split(/\n\s*\n/)
    .map(function (paragraph) {
      return paragraph.trim();
    })
    .filter(Boolean);
  return paragraphs.length
    ? '<div class="pf-body">' +
        paragraphs
          .map(function (paragraph) {
            return (
              "<p>" + escapeHtml(paragraph).replace(/\n/g, "<br>") + "</p>"
            );
          })
          .join("") +
        "</div>"
    : "";
}

// A mosaic of photos (arranged by mosaic.js); a click opens them in the photo viewer. class_name = extra class names.
// data-photo is the uploaded file. If its size is known, mosaic.js picks the version that fits its place, and the
// browser waits with loading it until it is about to be seen.
function galleryHtml(photos, alt, class_name) {
  var is_single = class_name === " one"; // (not arranged by mosaic.js)
  var photoSource = function (url) {
    if (is_single)
      return (
        ' src="' +
        escapeHtml(containUrl(url, pageWidth(), window.innerHeight * 0.85)) +
        '"' +
        placeHolder(url)
      );
    return photoSize(url)
      ? ' loading="lazy"'
      : ' src="' + escapeHtml(url) + '"';
  };
  return (
    '<div class="pf-gallery' +
    (class_name || "") +
    '">' +
    photos
      .map(function (photo) {
        return (
          '<figure tabindex="0" role="button" aria-label="' +
          escapeHtml(
            site_content.ui.photoOpen +
              (photo.caption ? ": " + photo.caption : ""),
          ) +
          '"><img data-photo="' +
          escapeHtml(photo.image) +
          '"' +
          photoSource(photo.image) +
          ' alt="' +
          escapeHtml(photo.caption || alt) +
          '">' +
          (photo.caption
            ? "<figcaption>" + escapeHtml(photo.caption) + "</figcaption>"
            : "") +
          "</figure>"
        );
      })
      .join("") +
    "</div>"
  );
}
// The photos on a card's page (when the project's card pages are "Text, then photos").
function cardPhotosHtml(card_data, title) {
  var photos = (card_data.photos || []).filter(function (photo) {
    return photo && photo.image;
  });
  // The card's own picture comes first, unless it is switched off (but never leave the page without any).
  if (card_data.ownPhoto !== "no" || !photos.length)
    photos = [{ image: card_data.image, caption: "" }].concat(photos);
  return galleryHtml(photos, title, photos.length > 1 ? " big" : " one");
}

// The page of one card on a project page: picture, text, and buttons to the project's website and code.
// With several photos per card, the text comes first and the photos below it.
function cardView(found) {
  var portfolio = site_content.portfolio,
    card_data = found.card,
    title = card_data.title || card_data.caption || found.project.title;
  var several_photos = found.project.cardPages === "photos",
    text = bodyHtml(
      card_data.body || (card_data.title ? card_data.caption : ""),
    );
  // The back link names the project page, with the same arrow as the other back links.
  var arrow = /^[^\p{L}\p{N}]*/u.exec(portfolio.backLabel || "< ")[0];
  return section(
    "",
    '<a class="back" href="/portefolje/' +
      escapeHtml(found.projectSlug) +
      '">' +
      escapeHtml(arrow + found.project.title) +
      '</a><h1 class="page">' +
      escapeHtml(title) +
      "</h1>" +
      // Its own picture is as wide as the page; the card's picture (often a logo) sits in a box. Neither is cut off.
      (several_photos
        ? text + cardPhotosHtml(card_data, title)
        : card_data.pageImage
          ? '<img class="pf-cover full" src="' +
            escapeHtml(
              containUrl(
                card_data.pageImage,
                pageWidth(),
                window.innerHeight * 0.85,
              ),
            ) +
            '"' +
            placeHolder(card_data.pageImage) +
            ' alt="' +
            escapeHtml(title) +
            '">'
          : '<div class="pf-cover whole">' +
            cardImage(card_data, title, pageWidth(), 400) +
            "</div>") +
      (several_photos ? "" : text) +
      (isExternal(card_data.link) || isExternal(card_data.repoUrl)
        ? '<div class="pf-actions">' +
          (isExternal(card_data.link)
            ? '<a class="btn" href="' +
              escapeHtml(card_data.link.trim()) +
              '" target="_blank" rel="noopener">' +
              escapeHtml(
                card_data.visitLabel ||
                  portfolio.visitLabel ||
                  "Besøk nettsiden",
              ) +
              "</a>"
            : "") +
          (isExternal(card_data.repoUrl)
            ? '<a class="btn o" href="' +
              escapeHtml(card_data.repoUrl.trim()) +
              '" target="_blank" rel="noopener">' +
              escapeHtml(portfolio.repoLabel || "GitHub >") +
              "</a>"
            : "") +
          "</div>"
        : ""),
  );
}

function projectView(slug) {
  var portfolio = site_content.portfolio,
    index = slugsOf(portfolio.items).indexOf(slug);
  // Back goes to the front page if the visitor came from there, otherwise to the portfolio list.
  var back_link = from_home
    ? '<a class="back" href="/">' +
      escapeHtml(portfolio.backLabelHome || "< Hjem") +
      "</a>"
    : '<a class="back" href="/portefolje">' +
      escapeHtml(portfolio.backLabel || "< Portefølje") +
      "</a>";
  if (index < 0)
    return section(
      "",
      back_link +
        '<h1 class="page">' +
        escapeHtml(portfolio.title) +
        "</h1><p>" +
        escapeHtml(portfolio.notFound || "Fant ikke dette prosjektet.") +
        "</p>",
    );
  var project = portfolio.items[index];
  // Old links to a project that now lives on another site go straight there.
  if (isExternal(project.externalUrl)) {
    location.replace(project.externalUrl.trim());
    return "";
  }
  var photos = (project.gallery || []).filter(function (photo) {
    return photo && photo.image;
  });
  var cards = cardsOf(project),
    card_slugs = slugsOf(cards),
    card_width = cardWidth(340);
  return section(
    "",
    back_link +
      '<h1 class="page">' +
      escapeHtml(project.title) +
      "</h1>" +
      (project.image
        ? '<img class="pf-cover" src="' +
          escapeHtml(
            coverUrl(project.image, pageWidth(), (pageWidth() * 10) / 23),
          ) +
          '" alt="' +
          escapeHtml(project.title) +
          '">'
        : "") +
      bodyHtml(project.body) +
      (project.videos || [])
        .map(function (video) {
          return videoHtml(video && video.url);
        })
        .join("") +
      (cards.length
        ? '<div class="grid pf-cards' +
          (project.cardPages === "photos" ? " fill" : "") +
          '">' +
          cards
            .map(function (card_data, index) {
              return (
                '<a class="card link" href="/portefolje/' +
                escapeHtml(slug + "/" + card_slugs[index]) +
                '">' +
                cardImage(
                  card_data,
                  card_data.title || card_data.caption || project.title,
                  card_width,
                  (card_width * 10) / 16,
                  project.cardPages === "photos",
                ) +
                '<div class="t">' +
                (card_data.title
                  ? "<h3>" + escapeHtml(card_data.title) + "</h3>"
                  : "") +
                (card_data.caption
                  ? "<p>" + escapeHtml(card_data.caption) + "</p>"
                  : "") +
                "</div></a>"
              );
            })
            .join("") +
          "</div>"
        : photos.length
          ? galleryHtml(photos, project.title)
          : "") +
      // The buttons sit side by side; the contact button always comes last.
      '<div class="pf-actions">' +
      (isExternal(project.linkUrl)
        ? '<a class="btn ' +
          (/(?:youtube\.com|youtu\.be)\//i.test(project.linkUrl) ? "yt" : "o") +
          '" href="' +
          escapeHtml(project.linkUrl.trim()) +
          '" target="_blank" rel="noopener">' +
          escapeHtml(project.linkLabel || project.linkUrl) +
          "</a>"
        : "") +
      '<a class="btn" href="' +
      escapeHtml(link(site_content.about.cta.href)) +
      '">' +
      escapeHtml(site_content.about.cta.label) +
      "</a></div>",
  );
}

// Shown on addresses that don't exist (the server sends the same title, with status 404).
export function notFoundView() {
  return section(
    "",
    '<h1 class="page">' +
      escapeHtml(site_content.seo.notFoundTitle) +
      "</h1><p>" +
      escapeHtml(site_content.ui.notFoundText) +
      '</p><a class="btn" href="/">' +
      escapeHtml(site_content.portfolio.backLabelHome || "< Hjem") +
      "</a>",
  );
}

// The banner is at most 480 pixels high, and its photos zoom in a little.
function bannerUrl(url) {
  return coverUrl(url, pageWidth() * 1.08, 480 * 1.08);
}

export var views = {
  hjem: function () {
    var hero = site_content.hero,
      slides = heroImages(hero, isMobile()).map(bannerUrl), // phones get each slide's mobile version, where it has one
      about = site_content.about,
      services = site_content.services,
      quotes = site_content.quote.items.filter(function (quote) {
        return quote.text;
      });
    return (
      '<div class="w"><div class="hero' +
      (slides.length ? " has-img" : "") +
      '">' +
      (slides.length
        ? '<div class="hero-clip"><div class="hero-bg" data-src="' +
          escapeHtml(slides[0]) +
          '" data-still="' +
          escapeHtml(bannerUrl(heroStill(hero, isMobile()))) +
          '" data-interval="' +
          escapeHtml(hero.interval) +
          '" style="--zoom:' +
          // each photo drifts in slowly for as long as it is shown (plus the fade out)
          ((parseFloat(hero.interval) >= 2
            ? Math.min(parseFloat(hero.interval), 60)
            : 5) +
            1.5) +
          's"><div class="hero-still"></div>' +
          slides
            .map(function (url, index) {
              // A video plays muted and on a loop, like a moving photo.
              return isVideo(url)
                ? '<div class="hero-slide vid' +
                    (index ? "" : " on") +
                    '" data-src="' +
                    escapeHtml(url) +
                    '"><video src="' +
                    escapeHtml(url) +
                    '" muted loop playsinline preload="' +
                    (index ? "metadata" : "auto") +
                    '" aria-hidden="true"></video></div>'
                : '<div class="hero-slide' +
                    (index ? "" : " on init") +
                    '" data-src="' +
                    escapeHtml(url) +
                    '" style="--hero-img:' +
                    escapeHtml(cssUrl(url)) +
                    '"></div>';
            })
            .join("") +
          "</div></div>"
        : "") +
      '<div class="cap">' +
      // (a page needs a main heading for search engines and screen readers, also when the banner shows no title)
      (hero.title
        ? "<h1>" + escapeHtml(hero.title) + "</h1>"
        : '<h1 class="unseen">' +
          escapeHtml(site_content.brand.name) +
          "</h1>") +
      (hero.text ? "<p>" + escapeHtml(hero.text) + "</p>" : "") +
      '<a class="btn" href="' +
      escapeHtml(link(hero.cta.href)) +
      '">' +
      escapeHtml(hero.cta.label) +
      "</a></div></div></div>" +
      section(
        "",
        '<div class="two">' +
          (about.image
            ? '<div class="ph photo"><img src="' +
              escapeHtml(
                // (next to the text it is as tall as the text: usually 400 to 600 pixels)
                isMobile()
                  ? coverUrl(about.image, pageWidth(), 300)
                  : coverUrl(about.image, 344, 500),
              ) +
              '" alt="' +
              escapeHtml(about.imageAlt) +
              '"></div>'
            : '<div class="ph">' + escapeHtml(about.imageAlt) + "</div>") +
          '<div class="x"><h2>' +
          escapeHtml(about.title) +
          "</h2>" +
          about.paragraphs
            .map(function (paragraph) {
              return "<p>" + escapeHtml(paragraph) + "</p>";
            })
            .join("") +
          '<a class="btn" href="' +
          escapeHtml(link(about.cta.href)) +
          '">' +
          escapeHtml(about.cta.label) +
          "</a></div></div>",
      ) +
      section(
        "",
        "<h2>" +
          escapeHtml(services.title) +
          '</h2><div class="grid">' +
          services.items
            .map(function (service, index) {
              return card(
                {
                  title: service.title,
                  text: service.text,
                  image: service.image,
                  photos: categoryPhotos(service, index),
                  color: service.color,
                  href: portfolioLink(service, index),
                },
                "",
                true,
                cardWidth(240, services.items.length),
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
                .map(function (quote) {
                  return (
                    '<blockquote>"' +
                    escapeHtml(quote.text) +
                    '"' +
                    (quote.author
                      ? "<br><b>- " + escapeHtml(quote.author) + "</b>"
                      : "") +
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
    var portfolio = site_content.portfolio;
    if (slug) {
      var found = findCard(portfolio.items, slug);
      return found && !isExternal(found.project.externalUrl)
        ? cardView(found)
        : projectView(slug);
    }
    var project_slugs = slugsOf(portfolio.items),
      categories = site_content.services.items;
    // The portfolio cards mirror the front-page categories: same title (or same position) = same photo.
    var catImage = function (project, index) {
      var category =
        categories.filter(function (candidate) {
          return (
            String(candidate.title).trim().toLowerCase() ===
            String(project.title).trim().toLowerCase()
          );
        })[0] || categories[index];
      return (category && category.image) || project.image;
    };
    return section(
      "",
      '<h1 class="page">' +
        escapeHtml(portfolio.title) +
        '</h1><p style="color:var(--mute)">' +
        escapeHtml(portfolio.intro) +
        '</p><div class="grid">' +
        portfolio.items
          .map(function (project, index) {
            return card(
              {
                title: project.title,
                text: project.text,
                image: catImage(project, index),
                photos: photosInside(project),
                color: project.color,
                href: isExternal(project.externalUrl)
                  ? project.externalUrl.trim()
                  : "/portefolje/" + project_slugs[index],
              },
              "",
              true,
              cardWidth(240, portfolio.items.length),
            );
          })
          .join("") +
        "</div>",
    );
  },
  kontakt: function () {
    var contact = site_content.contact,
      form = contact.form;
    return section(
      "",
      '<div class="two"><div class="x"><h1 class="page">' +
        escapeHtml(contact.title) +
        "</h1><p>" +
        escapeHtml(contact.phoneLabel) +
        ': <a class="l" href="tel:' +
        escapeHtml(contact.phone.replace(/\s/g, "")) +
        '">' +
        escapeHtml(contact.phone) +
        "</a><br>" +
        escapeHtml(contact.mailLabel) +
        ': <a class="l" href="mailto:' +
        escapeHtml(contact.email) +
        '">' +
        escapeHtml(contact.email) +
        "</a><br>" +
        contact.links
          .map(function (contact_link) {
            return (
              '<a class="l" href="' +
              escapeHtml(link(contact_link.href)) +
              '">' +
              escapeHtml(contact_link.label) +
              "</a>"
            );
          })
          .join(" | ") +
        "</p></div>" +
        '<div class="x"><label>' +
        escapeHtml(form.name) +
        '<input id="cn"></label><label>' +
        escapeHtml(form.email) +
        '<input id="ce" type="email" autocomplete="email"></label>' +
        '<div class="hp" aria-hidden="true"><label>' +
        escapeHtml(site_content.ui.honeypotLabel) +
        '<input id="ch" tabindex="-1" autocomplete="off"></label></div>' +
        "<label>" +
        escapeHtml(form.message) +
        '<textarea id="cm" rows="4"></textarea></label>' +
        '<button class="btn" id="cs" style="border:0;cursor:pointer">' +
        escapeHtml(form.submit) +
        '</button><p id="cx" style="color:var(--acc)"></p></div></div>',
    );
  },
};
