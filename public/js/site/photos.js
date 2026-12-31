// Which file to show for a photo: the server keeps smaller versions of every uploaded photo (server/photos.js).
var WIDTHS = [480, 800, 1200, 1600]; // the same as in server/config.js
var SHARPNESS_MAX = 2; // screens with even more pixels than this get no larger files (nobody can see the difference)

// The size in pixels of an uploaded photo -> { width, height }, or null if it isn't known (yet)
export function photoSize(url) {
  var size = (window.PHOTO_SIZES || {})[url];
  return size ? { width: size[0], height: size[1] } : null;
}
// The address of the smallest version that is sharp when the photo is shown this wide.
export function photoUrl(url, shown_width) {
  var size = photoSize(url);
  if (!size) return url;
  var needed = Math.min(
    shown_width * Math.min(window.devicePixelRatio || 1, SHARPNESS_MAX),
    size.width,
  );
  for (var index = 0; index < WIDTHS.length; index++)
    if (WIDTHS[index] >= needed) return url + "?w=" + WIDTHS[index];
  return url;
}
// For a photo that fills a box, where the sides or the top and bottom may be cut off.
export function coverUrl(url, box_width, box_height) {
  var size = photoSize(url);
  return size
    ? photoUrl(
        url,
        Math.max(box_width, (box_height * size.width) / size.height),
      )
    : url;
}
// For a photo that is shown whole inside a box.
export function containUrl(url, box_width, box_height) {
  var size = photoSize(url);
  return size
    ? photoUrl(
        url,
        Math.min(box_width, (box_height * size.width) / size.height),
      )
    : url;
}

// ---------- how big things are on this screen (the numbers come from css/style.css) ----------
var PAGE_MAX = 1400,
  PAGE_PADDING = 20,
  GRID_GAP = 20;
export function pageWidth() {
  return (
    Math.min(document.documentElement.clientWidth, PAGE_MAX) - 2 * PAGE_PADDING
  );
}
// The width of one card in a grid whose cards are at least "smallest" wide. count = the number of cards, if they
// stretch to fill the row (leave it out if they don't).
export function cardWidth(smallest, count) {
  var page_width = pageWidth(),
    columns = Math.max(
      1,
      Math.min(
        Math.floor((page_width + GRID_GAP) / (smallest + GRID_GAP)),
        count || Infinity,
      ),
    );
  return (page_width - GRID_GAP * (columns - 1)) / columns;
}
// Keeps the photo's place free while it loads, so the text below it doesn't jump. Returns an HTML attribute.
export function placeHolder(url) {
  var size = photoSize(url);
  return size
    ? ' style="aspect-ratio:' + size.width + "/" + size.height + '"'
    : "";
}
