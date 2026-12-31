import { photoSize, photoUrl } from "./photos.js";

// The photo mosaic on project pages. Every photo is shown whole, there are no holes, and tall, wide and square
// photos get about the same amount of space (in rows of equal height, tall ones would look tiny).
//
// How: the photos are divided, in order, into blocks as wide as the page. A block is split into two parts, side by
// side or on top of each other, each part is split again, and so on until every part is one photo. For any such
// split there is exactly one size for each photo that makes everything line up. All splits are tried, and the one
// that comes closest to giving each photo its fair share of space is used.

var BLOCK_MAX = 6; // most photos in one block (each one more makes about five times as many splits to try)

// The height of a part is always "slope * width + extra" (extra comes from the gaps between photos).
function photoPart(index, ratio) {
  return { index: index, slope: 1 / ratio, extra: 0 };
}
function joinParts(first, second, stacked, gap) {
  var sum = first.slope + second.slope;
  return {
    first: first,
    second: second,
    stacked: stacked,
    slope: stacked ? sum : (first.slope * second.slope) / sum,
    extra: stacked
      ? first.extra + second.extra + gap
      : (first.slope * second.extra + second.slope * first.extra) / sum -
        ((first.slope * second.slope) / sum) * gap,
  };
}
// Fills in the place of every photo in a part: { left, top, width, height }.
function placePart(part, left, top, width, gap, places) {
  if (part.index !== undefined) {
    places[part.index] = {
      left: left,
      top: top,
      width: width,
      height: part.slope * width,
    };
    return;
  }
  var first = part.first,
    second = part.second;
  if (part.stacked) {
    placePart(first, left, top, width, gap, places);
    top += first.slope * width + first.extra + gap;
    placePart(second, left, top, width, gap, places);
  } else {
    // both get the same height
    var first_width =
      (second.slope * (width - gap) + second.extra - first.extra) /
      (first.slope + second.slope);
    placePart(first, left, top, first_width, gap, places);
    left += first_width + gap;
    placePart(second, left, top, width - gap - first_width, gap, places);
  }
}

// How far a block is from the ideal (0 = every photo has exactly its fair share).
function blockCost(part, photos, width, gap, fair_area) {
  var places = {},
    cost = 0;
  placePart(part, 0, 0, width, gap, places);
  Object.keys(places).forEach(function (index) {
    var place = places[index],
      photo = photos[index];
    if (!(place.width > 0)) return (cost = Infinity);
    var off = Math.log(
      (place.width * place.height) / (fair_area * photo.share),
    );
    // Too small is worse than too big, and far off is much worse than a little off.
    cost += (off * off + 3 * Math.pow(off, 4)) * (off < 0 ? 1.5 : 1);
    // Enlarging a small file makes it blurry.
    var enlarged = Math.log(place.width / photo.width);
    if (enlarged > 0) cost += enlarged * enlarged * 4;
  });
  // A plain row of photos works, but is the least interesting to look at.
  var one_row = Object.keys(places).every(function (index) {
    return places[index].top === 0;
  });
  return cost + (one_row ? 0.25 : 0);
}

// photos: [{ width, height }] in pixels. Returns { places: [{ left, top, width, height }], height }.
export function mosaicLayout(photos, width, gap, fair_area) {
  var count = photos.length;
  // Big files may take a little more space than small ones.
  var sizes = photos
    .map(function (photo) {
      return photo.width * photo.height;
    })
    .sort(function (first, second) {
      return first - second;
    });
  var middle_size = sizes[Math.floor(count / 2)];
  photos = photos.map(function (photo) {
    var size = (photo.width * photo.height) / middle_size;
    return {
      width: photo.width,
      ratio: photo.width / photo.height,
      share: Math.min(1.3, Math.max(0.6, Math.pow(size, 0.35))),
    };
  });

  // Every way to split the photos from start up to (not including) end.
  var known_splits = {};
  function splitsOf(start, end) {
    var key = start + "-" + end;
    if (known_splits[key]) return known_splits[key];
    var splits = [];
    if (end - start === 1) splits.push(photoPart(start, photos[start].ratio));
    for (var middle = start + 1; middle < end; middle++)
      splitsOf(start, middle).forEach(function (first) {
        splitsOf(middle, end).forEach(function (second) {
          splits.push(joinParts(first, second, false, gap));
          splits.push(joinParts(first, second, true, gap));
        });
      });
    return (known_splits[key] = splits);
  }

  // best[end] = the best way to arrange the first "end" photos.
  var best = [{ cost: 0 }];
  for (var end = 1; end <= count; end++) {
    best[end] = { cost: Infinity };
    for (var start = Math.max(0, end - BLOCK_MAX); start < end; start++)
      splitsOf(start, end).forEach(function (part) {
        var cost =
          best[start].cost + blockCost(part, photos, width, gap, fair_area);
        if (cost < best[end].cost)
          best[end] = { cost: cost, part: part, start: start };
      });
  }

  var blocks = [];
  for (var at = count; at > 0; at = best[at].start)
    blocks.unshift(best[at].part);
  var places = [],
    top = 0;
  blocks.forEach(function (part) {
    placePart(part, 0, top, width, gap, places);
    top += part.slope * width + part.extra + gap;
  });
  return { places: places, height: top - gap };
}

// ---------- on the page ----------
var known_sizes = {}; // sizes in pixels by address, of photos the server didn't know the size of
var UNKNOWN_SIZE = { width: 1500, height: 1000 }; // for a photo that can't be loaded
var WAIT_MS = 4000; // longest wait for the photos' sizes
var resize_observers = [];

function sizeOf(image) {
  var url = image.getAttribute("data-photo"),
    size = photoSize(url);
  if (size) return size;
  if (image.naturalWidth && image.naturalHeight)
    known_sizes[url] = {
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  return known_sizes[url];
}
// Now that its place is known, choose the file for it (a larger one if the place has become larger).
function loadPhoto(image, shown_width) {
  var url = image.getAttribute("data-photo");
  if (!photoSize(url)) return; // (is loading the uploaded file already)
  var loaded_for = +image.getAttribute("data-width") || 0;
  if (shown_width <= loaded_for) return;
  image.setAttribute("data-width", Math.ceil(shown_width));
  var src = photoUrl(url, shown_width);
  if (image.getAttribute("src") !== src) image.src = src;
}
function arrange(gallery) {
  var width = gallery.clientWidth;
  if (!width) return;
  var figures = Array.prototype.slice.call(gallery.children),
    photos = figures.map(function (figure) {
      return sizeOf(figure.querySelector("img")) || UNKNOWN_SIZE;
    });
  // About how many photos fit next to each other (fewer, so larger, on a card's own page)
  var across = width < 500 ? 1.7 : width < 900 ? 2.4 : 3.2;
  if (gallery.classList.contains("big")) across *= 0.8;
  var gap = width < 700 ? 6 : 8,
    side = width / across,
    fair_area = side * side * 0.75,
    layout = mosaicLayout(photos, width, gap, fair_area);
  // One to four photos don't have to fill the whole width if that makes them huge.
  var isTooTall = function (place) {
    return place.height > side * 1.7;
  };
  var narrower = width;
  while (
    photos.length <= 4 &&
    layout.places.some(isTooTall) &&
    narrower > side
  ) {
    narrower *= 0.94;
    layout = mosaicLayout(photos, narrower, gap, fair_area);
  }
  figures.forEach(function (figure, index) {
    var place = layout.places[index];
    ["left", "top", "width", "height"].forEach(function (property) {
      figure.style[property] = place[property].toFixed(2) + "px";
    });
    loadPhoto(figure.querySelector("img"), place.width);
  });
  gallery.style.height = layout.height.toFixed(2) + "px";
  gallery.classList.add("arranged");
}

// Lays out the galleries on the page. Resolves when they are in place (the photos may still be loading). Usually the
// server knows every photo's size; if not, it is known as soon as the first part of the file has arrived.
export function arrangeGalleries() {
  resize_observers.forEach(function (observer) {
    observer.disconnect();
  });
  resize_observers = [];
  var galleries = Array.prototype.slice.call(
    document.querySelectorAll("#app .pf-gallery:not(.one)"),
  );
  return Promise.all(
    galleries.map(function (gallery) {
      var images = Array.prototype.slice.call(gallery.querySelectorAll("img")),
        deadline = Date.now() + WAIT_MS;
      var allKnown = function () {
        return images.every(function (image) {
          return sizeOf(image) || image.complete;
        });
      };
      var finish = function () {
        arrange(gallery);
        watchSlowPhotos(gallery, images);
        followWidth(gallery);
      };
      if (images.every(sizeOf)) return finish();
      return new Promise(function (resolve) {
        var timer = setInterval(function () {
          if (gallery.isConnected && !allKnown() && Date.now() < deadline)
            return;
          clearInterval(timer);
          if (gallery.isConnected) finish();
          resolve();
        }, 40);
      });
    }),
  );
}
// A photo that was too slow (see WAIT_MS) got a guessed place, and would be cut off there. Lay out again as soon as
// its real proportions are known, which is long before the whole file has arrived.
function watchSlowPhotos(gallery, images) {
  var known_count = images.filter(sizeOf).length;
  if (known_count === images.length) return;
  var timer = setInterval(function () {
    var count = gallery.isConnected ? images.filter(sizeOf).length : 0;
    if (count > known_count) {
      known_count = count;
      arrange(gallery);
    }
    if (!gallery.isConnected || count === images.length) clearInterval(timer);
  }, 100);
}
// Lay out again when the page gets wider or narrower (e.g. a phone turned sideways).
function followWidth(gallery) {
  if (!("ResizeObserver" in window)) return;
  var last_width = gallery.clientWidth;
  var observer = new ResizeObserver(function () {
    if (gallery.clientWidth === last_width) return;
    last_width = gallery.clientWidth;
    arrange(gallery);
  });
  observer.observe(gallery);
  resize_observers.push(observer);
}
