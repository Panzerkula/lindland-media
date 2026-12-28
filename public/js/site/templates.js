// Pieces of HTML that several pages use: cards, sections, banner photos, video embeds.
import { D } from "./state.js";
import { esc, link } from "./dom.js";
import { slugs } from "./slugs.js";

// A card with a photo shows only the photo (no title on it); without a photo it shows a coloured box with the title.
export function media(item) {
  return item.image
    ? '<div class="ph photo"><img src="' +
        esc(item.image) +
        '" alt="' +
        esc(item.title) +
        '"></div>'
    : '<div class="ph ' +
        esc(item.color || "") +
        '">' +
        esc(item.title) +
        "</div>";
}
// Full web addresses (https://...) open in a new tab; page addresses stay in the site.
export function isExternal(h) {
  return /^https?:\/\//i.test(String(h || "").trim());
}
function newTab(h) {
  return isExternal(h) ? ' target="_blank" rel="noopener"' : "";
}
// whole = the entire card is the link (the button then is only a look, since links cannot sit inside links).
export function card(item, btnLabel, whole) {
  var all = whole && item.href;
  return (
    (all
      ? '<a class="card link" href="' +
        esc(link(item.href)) +
        '"' +
        newTab(item.href) +
        ">"
      : '<div class="card">') +
    media(item) +
    '<div class="t"><h3>' +
    esc(item.title) +
    "</h3><p>" +
    esc(item.text) +
    "</p>" +
    (btnLabel && all
      ? '<span class="btn">' + esc(btnLabel) + "</span>"
      : btnLabel
        ? '<a class="btn" href="' +
          esc(link(item.href || "#kontakt")) +
          '"' +
          newTab(item.href) +
          ">" +
          esc(btnLabel) +
          "</a>"
        : "") +
    "</div>" +
    (all ? "</a>" : "</div>")
  );
}
// The portfolio page that belongs to a front-page category: same title, otherwise same position.
export function portfolioLink(cat, n) {
  var its = D.portfolio.items,
    ss = slugs(its),
    t = String(cat.title).trim().toLowerCase();
  var k = its
    .map(function (x) {
      return String(x.title).trim().toLowerCase();
    })
    .indexOf(t);
  if (k < 0) k = n < its.length ? n : -1;
  if (k < 0) return "";
  return isExternal(its[k].externalUrl)
    ? its[k].externalUrl.trim()
    : "#portefolje/" + ss[k];
}
export function section(cls, inner) {
  return (
    '<section class="' + cls + '"><div class="w">' + inner + "</div></section>"
  );
}

// A banner entry can be a short video (MP4 or WebM) instead of a photo.
export function isVideo(u) {
  return /\.(mp4|webm)(\?|#|$)|^data:video\//i.test(String(u || ""));
}

// All banner photos, in order: the "image" field first, then the extra "images" list.
// The banner's photos and videos. On a phone, a slide's "mobile version" (if it has one) replaces its normal file.
export function heroImages(h, mobile) {
  var pick = function (normal, small) {
    return (mobile && small) || normal;
  };
  return [pick(h.image, h.mobileImage)]
    .concat(
      (h.images || []).map(function (o) {
        return o && pick(o.image, o.mobileImage);
      }),
    )
    .filter(Boolean);
}
// The photo shown when a banner video doesn't play ("" = none).
export function heroStill(h, mobile) {
  return (mobile && h.stillMobileImage) || h.stillImage || "";
}
// Does the banner look different on a phone? (If not, switching between phone and desktop width needs no redraw.)
export function heroDiffers(h) {
  return (
    heroImages(h, true).join("|") !== heroImages(h, false).join("|") ||
    heroStill(h, true) !== heroStill(h, false)
  );
}

// ---------- video embeds ----------
export function videoHtml(url) {
  url = String(url || "").trim();
  if (!url) return "";
  var m,
    src = "";
  if (
    (m =
      /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(
        url,
      ))
  )
    src = "https://www.youtube-nocookie.com/embed/" + m[1];
  else if ((m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url)))
    src = "https://player.vimeo.com/video/" + m[1];
  if (src)
    return (
      '<iframe class="pf-video" src="' +
      src +
      '" loading="lazy" allowfullscreen title="' +
      esc(D.ui.videoTitle) +
      '" referrerpolicy="strict-origin-when-cross-origin"></iframe>'
    );
  return /^https?:\/\//i.test(url)
    ? '<p><a class="l" href="' +
        esc(url) +
        '" target="_blank" rel="noopener">' +
        esc(url) +
        "</a></p>"
    : "";
}
