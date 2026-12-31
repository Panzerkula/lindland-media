// The category cards (front page and portfolio list): a card first shows its own photo, and then fades through the
// photos that are inside the category. It starts when the card comes on screen, and starts over the next time it does.
import { byId, escapeHtml, reduce_motion } from "./dom.js";
import { coverUrl, containUrl } from "./photos.js";
import { cardsOf } from "./slugs.js";

var COVER_MS = 3000, // how long the card's own photo is shown
  PHOTO_MS = 3000, // how long each of the photos inside is shown (after it has faded in)
  FADE_MS = 1200, // the same as the animation of .card-photo in css/style.css
  STAGGER_MS = 250; // each card changes this much later than the one before it
// A photo fills the card if at least this much of its width or height can be seen then. Otherwise (tall posters, for
// example) it is shown whole, with a blurred copy of itself behind it.
var SEEN_WIDTH = 0.85, // (the sides often have text or a logo, so not much of them may be cut off)
  SEEN_HEIGHT = 0.65;
var observer = null,
  generation = 0;

// The photos inside a category, as an HTML attribute for its card ("" = none).
export function photosInside(project) {
  var project_cards = cardsOf(project),
    has_logos = project_cards.length && project.cardPages !== "photos"; // (shown whole on their own page too)
  var photos = (project_cards.length ? project_cards : project.gallery || [])
    .filter(function (photo) {
      return photo && photo.image;
    })
    .map(function (photo) {
      return {
        light: photo.imageLight || photo.image,
        dark: photo.imageDark || photo.image,
        is_logo: !!has_logos,
      };
    });
  return photos.length
    ? ' data-photos="' + escapeHtml(JSON.stringify(photos)) + '"'
    : "";
}

// Resolves to an image that is ready to be shown, or null if it can't be loaded.
function loadImage(url, class_name) {
  var image = new Image();
  image.alt = "";
  image.className = "on " + class_name;
  image.src = url;
  return image.decode().then(
    function () {
      return image;
    },
    function () {
      return null;
    },
  );
}
// Resolves to a layer with the photo, that fits in the box, or null if the photo can't be loaded.
function photoLayer(photo, box) {
  var width = box.offsetWidth,
    height = box.offsetHeight,
    layer = document.createElement("div");
  layer.className = "card-photo";
  layer.setAttribute("aria-hidden", "true");
  if (photo.is_logo) {
    // (a logo can have a light and a dark mode version: the stylesheet shows the one that fits)
    var has_versions = photo.light !== photo.dark;
    return Promise.all([
      loadImage(
        containUrl(photo.light, width, height),
        has_versions ? "only-light" : "",
      ),
      has_versions
        ? loadImage(containUrl(photo.dark, width, height), "only-dark")
        : null,
    ]).then(function (images) {
      if (!images[0] || (has_versions && !images[1])) return null;
      layer.classList.add("logo");
      images.filter(Boolean).forEach(function (image) {
        layer.appendChild(image);
      });
      return layer;
    });
  }
  return loadImage(coverUrl(photo.light, width, height), "").then(
    function (image) {
      if (!image) return null;
      var shape = image.naturalWidth / image.naturalHeight / (width / height);
      if (1 / shape < SEEN_WIDTH || shape < SEEN_HEIGHT) {
        var backdrop = image.cloneNode();
        backdrop.className = "on backdrop";
        layer.classList.add("whole");
        layer.appendChild(backdrop);
      }
      layer.appendChild(image);
      return layer;
    },
  );
}

// Returns the functions that start and stop the photos of one card.
function photoShow(box, delay) {
  var photos = JSON.parse(box.getAttribute("data-photos")),
    current_index = -1, // -1 = the card's own photo
    timer = null,
    run = 0, // counts the starts and stops, so that a photo that is ready too late isn't shown
    is_running = false;
  function layers() {
    return Array.prototype.slice.call(box.querySelectorAll(".card-photo"));
  }
  function wait(duration) {
    clearTimeout(timer);
    timer = setTimeout(showNext, duration);
  }
  function showNext() {
    if (document.hidden) return wait(1000); // in another tab
    var this_run = run,
      old_layers = layers();
    current_index++;
    if (current_index === photos.length) {
      // Round again: the last photo fades away from the card's own photo, which is still there behind it.
      current_index = -1;
      old_layers.forEach(function (layer) {
        layer.classList.add("leaving");
      });
      setTimeout(function () {
        old_layers.forEach(function (layer) {
          layer.remove();
        });
      }, FADE_MS);
      return wait(COVER_MS + FADE_MS);
    }
    photoLayer(photos[current_index], box).then(function (layer) {
      if (this_run !== run || !box.isConnected) return;
      if (!layer) return wait(PHOTO_MS); // can't be loaded: skip it
      box.appendChild(layer);
      setTimeout(function () {
        old_layers.forEach(function (old_layer) {
          old_layer.remove(); // (covered by the new one by now)
        });
      }, FADE_MS + 100);
      wait(PHOTO_MS + FADE_MS);
    });
  }
  return {
    start: function () {
      if (is_running) return;
      is_running = true;
      var this_run = ++run,
        begin = function () {
          if (this_run === run) wait(COVER_MS + delay);
        };
      box.querySelector("img").decode().then(begin, begin); // count from when the card's own photo is there
    },
    stop: function () {
      if (!is_running) return;
      is_running = false;
      run++;
      clearTimeout(timer);
      current_index = -1;
      layers().forEach(function (layer) {
        layer.remove();
      });
    },
  };
}

export function startCards() {
  if (observer) observer.disconnect();
  observer = null;
  var this_generation = ++generation;
  if (reduce_motion || !("IntersectionObserver" in window)) return;
  var shows = new Map();
  observer = new IntersectionObserver(
    function (entries) {
      if (this_generation !== generation) return;
      entries.forEach(function (entry) {
        var show = shows.get(entry.target);
        if (entry.intersectionRatio >= 0.5) show.start();
        else if (!entry.isIntersecting) show.stop(); // completely off the screen
      });
    },
    { threshold: [0, 0.5] },
  );
  byId("app")
    .querySelectorAll(".ph[data-photos]")
    .forEach(function (box, index) {
      shows.set(box, photoShow(box, index * STAGGER_MS));
      observer.observe(box);
    });
}
