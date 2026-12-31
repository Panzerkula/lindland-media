// Pieces of HTML that several pages use: cards, sections, banner photos, video embeds.
import { site_content } from "./state.js";
import { escapeHtml, link } from "./dom.js";
import { slugsOf } from "./slugs.js";
import { coverUrl } from "./photos.js";
import { photosInside } from "./cards.js";

// A card with a photo shows only the photo (no title on it); without a photo it shows a coloured box with the title.
// width = how wide the card is on this screen
export function cardMedia(item, width) {
  return item.image
    ? '<div class="ph photo"' +
        (item.photos || "") + // (the photos inside the category, see cards.js)
        '><img src="' +
        escapeHtml(coverUrl(item.image, width, (width * 16) / 25)) +
        '" alt="' +
        escapeHtml(item.title) +
        '"></div>'
    : '<div class="ph ' +
        escapeHtml(item.color || "") +
        '">' +
        escapeHtml(item.title) +
        "</div>";
}
// Full web addresses (https://...) open in a new tab; page addresses stay in the site.
export function isExternal(href) {
  return /^https?:\/\//i.test(String(href || "").trim());
}
function newTab(href) {
  return isExternal(href) ? ' target="_blank" rel="noopener"' : "";
}
// whole_card = the entire card is the link (the button then is only a look, since links cannot sit inside links).
export function card(item, button_label, whole_card, width) {
  var is_link = whole_card && item.href;
  return (
    (is_link
      ? '<a class="card link" href="' +
        escapeHtml(link(item.href)) +
        '"' +
        newTab(item.href) +
        ">"
      : '<div class="card">') +
    cardMedia(item, width) +
    '<div class="t"><h3>' +
    escapeHtml(item.title) +
    "</h3><p>" +
    escapeHtml(item.text) +
    "</p>" +
    (button_label && is_link
      ? '<span class="btn">' + escapeHtml(button_label) + "</span>"
      : button_label
        ? '<a class="btn" href="' +
          escapeHtml(link(item.href || "#kontakt")) +
          '"' +
          newTab(item.href) +
          ">" +
          escapeHtml(button_label) +
          "</a>"
        : "") +
    "</div>" +
    (is_link ? "</a>" : "</div>")
  );
}
// The project that belongs to a front-page category: same title, otherwise same position (-1 = none).
function projectIndex(category, index) {
  var projects = site_content.portfolio.items,
    title = String(category.title).trim().toLowerCase();
  var match = projects
    .map(function (project) {
      return String(project.title).trim().toLowerCase();
    })
    .indexOf(title);
  if (match < 0) match = index < projects.length ? index : -1;
  return match;
}
// The photos inside it, for its card.
export function categoryPhotos(category, index) {
  var match = projectIndex(category, index);
  return match < 0 ? "" : photosInside(site_content.portfolio.items[match]);
}
// The address of its page.
export function portfolioLink(category, index) {
  var projects = site_content.portfolio.items,
    project_slugs = slugsOf(projects),
    match = projectIndex(category, index);
  if (match < 0) return "";
  return isExternal(projects[match].externalUrl)
    ? projects[match].externalUrl.trim()
    : "#portefolje/" + project_slugs[match];
}
export function section(class_name, inner_html) {
  return (
    '<section class="' +
    class_name +
    '"><div class="w">' +
    inner_html +
    "</div></section>"
  );
}

// A banner entry can be a short video (MP4 or WebM) instead of a photo.
export function isVideo(url) {
  return /\.(mp4|webm)(\?|#|$)|^data:video\//i.test(String(url || ""));
}

// All banner photos, in order: the "image" field first, then the extra "images" list.
// The banner's photos and videos. On a phone, a slide's "mobile version" (if it has one) replaces its normal file.
export function heroImages(hero, mobile) {
  var pick = function (normal, mobile_version) {
    return (mobile && mobile_version) || normal;
  };
  return [pick(hero.image, hero.mobileImage)]
    .concat(
      (hero.images || []).map(function (slide) {
        return slide && pick(slide.image, slide.mobileImage);
      }),
    )
    .filter(Boolean);
}
// The photo shown when a banner video doesn't play ("" = none).
export function heroStill(hero, mobile) {
  return (mobile && hero.stillMobileImage) || hero.stillImage || "";
}
// Does the banner look different on a phone? (If not, switching between phone and desktop width needs no redraw.)
export function heroDiffers(hero) {
  return (
    heroImages(hero, true).join("|") !== heroImages(hero, false).join("|") ||
    heroStill(hero, true) !== heroStill(hero, false)
  );
}

// ---------- video embeds ----------
export function videoHtml(url) {
  url = String(url || "").trim();
  if (!url) return "";
  var match,
    embed_url = "";
  if (
    (match =
      /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(
        url,
      ))
  )
    embed_url = "https://www.youtube-nocookie.com/embed/" + match[1];
  else if ((match = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url)))
    embed_url = "https://player.vimeo.com/video/" + match[1];
  if (embed_url)
    return (
      // (the player is heavy to load, so startVideos() in effects.js does that when the page has finished moving;
      // the connection is made ready in the meantime)
      '<link rel="preconnect" href="' +
      new URL(embed_url).origin +
      '"><iframe class="pf-video" data-src="' +
      embed_url +
      '" loading="lazy" allowfullscreen title="' +
      escapeHtml(site_content.ui.videoTitle) +
      '" referrerpolicy="strict-origin-when-cross-origin"></iframe>'
    );
  return /^https?:\/\//i.test(url)
    ? '<p><a class="l" href="' +
        escapeHtml(url) +
        '" target="_blank" rel="noopener">' +
        escapeHtml(url) +
        "</a></p>"
    : "";
}
