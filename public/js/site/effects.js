// Motion and image loading: page swipe, fade-in while scrolling, banner slideshow, photo fade-in.
import { byId, cssUrl, reduce_motion } from "./dom.js";
import { isVideo } from "./templates.js";

// Swipe direction between pages follows the order of the menu.
// Moving to a page further right in the menu: new content slides in from the right (and vice versa).
// To flip it, change SWIPE_FLIP to true.
var SWIPE_FLIP = false;
export function swipe(direction) {
  var main = byId("app");
  main.classList.remove("in-right", "in-left");
  void main.offsetWidth; // restart the animation
  main.classList.add(direction > 0 !== SWIPE_FLIP ? "in-right" : "in-left");
  main.addEventListener("animationend", function done() {
    main.classList.remove("in-right", "in-left");
    main.removeEventListener("animationend", done);
  });
}

// ---------- opening a card: it zooms towards you and fades out, while its page fades in behind it ----------
// ---------- going back: the page you are leaving shrinks into the card it was opened from ----------
var ZOOM_MS = 520;
var FADE_START = 0.4; // how far the zoom has come (0 to 1) when the fading starts
// The same timing for what leaves and what appears, so one fades in exactly as fast as the other fades out.
var ZOOM_TIMING = {
  duration: ZOOM_MS,
  easing: "cubic-bezier(0.3, 0, 0.2, 1)",
  fill: "forwards", // what left stays invisible until it is removed
};
// Going back:
var BACK_MS = 620;
var BACK_FADE_START = 0.35; // when the page starts to fade (part of the time); by then it is well on its way to the card
var BACK_STEPS = 24; // the shape is worked out for this many moments along the way
// With no card to go to (e.g. the logo on the contact page) it just gets smaller and moves a little to the right.
var PAGE_SCALE = 0.7,
  PAGE_PAN = 0.12; // (part of the screen's width)
var page_animations = [];
// Lifts the card off the page, so it stays on screen while the page behind it is replaced.
// Returns what zoomCard() needs. Call it before the new page is drawn.
export function liftCard(card) {
  var place = card.getBoundingClientRect(),
    layer = document.createElement("div");
  // (same classes as the card's list, because the look of a card depends on them)
  layer.className = card.parentNode.className + " card-zoom";
  layer.setAttribute("aria-hidden", "true");
  ["left", "top", "width", "height"].forEach(function (property) {
    layer.style[property] = place[property] + "px";
  });
  card.classList.remove("rv", "shown");
  card.tabIndex = -1;
  layer.appendChild(card);
  document.body.appendChild(layer);
  return { layer: layer, place: place };
}
export function zoomCard(lifted) {
  var place = lifted.place,
    screen_width = document.documentElement.clientWidth,
    screen_height = window.innerHeight;
  // Grows towards the size of the screen (a card on a phone is nearly that wide already, so it always grows a little)
  var scale = Math.min(2.4, Math.max(1.35, (screen_width * 0.9) / place.width));
  // ... and moves most of the way to the middle.
  var move_x = (screen_width / 2 - (place.left + place.width / 2)) * 0.8,
    move_y = (screen_height / 2 - (place.top + place.height / 2)) * 0.8;
  var end =
    "translate(" + move_x + "px, " + move_y + "px) scale(" + scale + ")";
  showPage(0.94);
  zoomAway(lifted.layer, end);
}
// The new page fades in (with the footer), growing from the given size.
function showPage(scale) {
  var origin = "50% 40vh"; // about the middle of the screen, however long the page is
  fadeInPage(FADE_START, ZOOM_TIMING);
  page_animations.push(
    byId("app").animate(
      [
        { transform: "scale(" + scale + ")", transformOrigin: origin },
        { transform: "none", transformOrigin: origin },
      ],
      ZOOM_TIMING,
    ),
  );
}
function fadeInPage(fade_start, timing) {
  page_animations = [byId("app"), document.querySelector("body > footer")].map(
    function (element) {
      return element.animate(
        [{ opacity: 0 }, { opacity: 0, offset: fade_start }, { opacity: 1 }],
        timing,
      );
    },
  );
}
function zoomAway(layer, end) {
  layer.animate(
    [
      { transform: "none", opacity: 1 },
      { opacity: 1, offset: FADE_START },
      { transform: end, opacity: 0 },
    ],
    ZOOM_TIMING,
  ).onfinish = clearLifted;
}

// Takes the page you are leaving out of the flow, but keeps it on screen, and puts an empty one in its place.
// (It isn't moved to another element: that would make embedded videos load again and flash.)
// Returns what zoomPage() needs. Call it before the new page is drawn.
export function liftPage() {
  var old_page = byId("app"),
    place = old_page.getBoundingClientRect(),
    new_page = document.createElement("main"),
    shadow = document.createElement("div"),
    bar_height = document.querySelector("header").offsetHeight;
  old_page.appendChild(document.querySelector("body > footer").cloneNode(true));
  old_page.removeAttribute("id");
  old_page.className = "page-zoom";
  old_page.inert = true;
  old_page.style.top = place.top + "px";
  old_page.style.width = shadow.style.width = place.width + "px";
  // (the shadow is an element of its own, since the page is cut to shape and that would cut off its shadow too)
  shadow.className = "page-zoom-shadow";
  shadow.style.top = bar_height + "px";
  new_page.id = "app";
  old_page.before(new_page, shadow);
  return {
    page: old_page,
    shadow: shadow,
    top: place.top,
    full_height: old_page.offsetHeight,
    // the part that is on the screen, below the menu bar: only this shrinks, not the rest of a long page
    seen: {
      left: 0,
      top: bar_height,
      width: place.width,
      height: window.innerHeight - bar_height,
    },
  };
}
// The card on the new page that leads to the page you left, e.g. "portefolje/foto". From a card's own page
// to the front page it is the card of the project it belongs to.
export function findOrigin(left_page) {
  var best = null,
    best_length = 0;
  byId("app")
    .querySelectorAll("a.card.link")
    .forEach(function (card) {
      var address = "";
      try {
        if (card.origin === location.origin)
          address = decodeURIComponent(card.pathname).slice(1);
      } catch (error) {}
      if (
        address.indexOf("/") > 0 &&
        address.length > best_length &&
        (left_page + "/").indexOf(address + "/") === 0
      ) {
        best = card;
        best_length = address.length;
      }
    });
  return best;
}
// Where an element is on the page, not counting any movement it is in the middle of.
function placeOf(element) {
  var place = {
    left: 0,
    top: 0,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
  for (var parent = element; parent; parent = parent.offsetParent) {
    place.left += parent.offsetLeft;
    place.top += parent.offsetTop;
  }
  return place;
}
// How far down the new page starts: at the top, unless the card you go back to would be out of sight there.
export function startPosition(origin_card) {
  if (!origin_card) return 0;
  var place = placeOf(origin_card),
    bar_height = document.querySelector("header").offsetHeight;
  if (place.top + place.height + 20 <= window.innerHeight) return 0;
  return Math.max(
    0,
    place.top - (bar_height + window.innerHeight - place.height) / 2,
  );
}
export function zoomPage(lifted, origin_card) {
  var from = lifted.seen,
    to;
  if (origin_card) {
    to = placeOf(origin_card);
    to.top -= window.scrollY;
  } else
    to = {
      left: from.width * ((1 - PAGE_SCALE) / 2 + PAGE_PAN),
      top: from.top + (from.height * (1 - PAGE_SCALE)) / 2,
      width: from.width * PAGE_SCALE,
      height: from.height * PAGE_SCALE,
    };
  var page_steps = [],
    shadow_steps = [];
  for (var step = 0; step <= BACK_STEPS; step++) {
    var between = function (name) {
      return from[name] + ((to[name] - from[name]) * step) / BACK_STEPS;
    };
    var left = between("left"),
      top = between("top"),
      width = between("width"),
      height = between("height");
    // The page keeps its proportions and always fills the shape; what sticks out is cut off evenly.
    var scale = Math.max(width / from.width, height / from.height),
      cut_x = (from.width - width / scale) / 2,
      cut_y = from.top - lifted.top + (from.height - height / scale) / 2;
    page_steps.push({
      transform:
        "translate(" +
        (left - cut_x * scale) +
        "px, " +
        (top - lifted.top - cut_y * scale) +
        "px) scale(" +
        scale +
        ")",
      clipPath:
        "inset(" +
        [cut_y, cut_x, lifted.full_height - cut_y - height / scale, cut_x]
          .map(function (cut) {
            return cut.toFixed(2) + "px";
          })
          .join(" ") +
        ")",
    });
    shadow_steps.push({
      transform:
        "translate(" +
        left +
        "px, " +
        (top - from.top) +
        "px) scale(" +
        width / from.width +
        ", " +
        height / from.height +
        ")",
    });
  }
  var moving = {
    duration: BACK_MS,
    easing: "cubic-bezier(0.3, 0, 0.2, 1)",
    fill: "forwards",
  };
  var fading = { duration: BACK_MS, easing: "linear", fill: "forwards" };
  // The new page appears exactly as fast as the old one disappears.
  fadeInPage(BACK_FADE_START, fading);
  lifted.page.animate(page_steps, moving);
  lifted.shadow.animate(shadow_steps, moving);
  [lifted.shadow, lifted.page].forEach(function (layer) {
    layer.animate(
      [{ opacity: 1 }, { opacity: 1, offset: BACK_FADE_START }, { opacity: 0 }],
      fading,
    ).onfinish = clearLifted;
  });
}
export function clearLifted() {
  page_animations.forEach(function (animation) {
    animation.cancel();
  });
  page_animations = [];
  document
    .querySelectorAll(".card-zoom, .page-zoom, .page-zoom-shadow")
    .forEach(function (layer) {
      layer.remove();
    });
}

// ---------- fade in from the left while scrolling, and back out when leaving the screen ----------
var REVEAL =
  ".hero .cap, .hero-bg, .pf-cover, .pf-body p, .pf-video, .pf-gallery figure, section .w > h1, section .w > h2, section .w > p, .card, .two .ph, .two .x, .quotes";
var observer = null,
  reveal_token = 0;
// Resolves true when an image is downloaded and decoded, false if it fails or takes longer than 4 s.
// Successful loads are remembered; failures are retried next time.
var preloaded = {};
export function preload(url) {
  if (preloaded[url]) return preloaded[url];
  if (isVideo(url))
    // A video counts as ready once its first frame is known (the browser fetches the rest as it plays).
    return (preloaded[url] = new Promise(function (resolve) {
      var video = document.createElement("video"),
        timeout = setTimeout(function () {
          done(false);
        }, 8000),
        grace;
      function done(loaded) {
        clearTimeout(timeout);
        clearTimeout(grace);
        video.onloadedmetadata = video.onloadeddata = video.onerror = null; // (emptying the element below would otherwise count as an error)
        if (!loaded) delete preloaded[url];
        video.removeAttribute("src");
        video.load();
        resolve(loaded);
      }
      video.preload = "metadata";
      video.muted = true;
      video.onloadeddata = function () {
        done(true);
      };
      // iPhones and iPads never fetch a frame for a video that isn't playing, so "loadeddata" doesn't come there.
      // Knowing the video's size and length is enough: give the first frame a moment, then carry on.
      video.onloadedmetadata = function () {
        grace = setTimeout(function () {
          done(true);
        }, 700);
      };
      video.onerror = function () {
        done(false);
      };
      video.src = url;
    }));
  return (preloaded[url] = new Promise(function (resolve) {
    var image = new Image(),
      timeout = setTimeout(function () {
        finish(false);
      }, 4000);
    function finish(loaded) {
      clearTimeout(timeout);
      if (!loaded) delete preloaded[url];
      resolve(loaded);
    }
    image.onload = function () {
      (image.decode ? image.decode() : Promise.resolve()).then(
        function () {
          finish(true);
        },
        function () {
          finish(true);
        },
      );
    };
    image.onerror = function () {
      finish(false);
    };
    image.src = url;
  }));
}
// The banner shows only the page background while its photo loads. If the photo can't be loaded,
// fall back to the blue gradient so the white banner text stays readable.
export function guardHero() {
  var background = byId("app").querySelector(".hero-bg");
  if (!background) return;
  var hero = background.parentNode.parentNode;
  preload(background.getAttribute("data-src")).then(function (loaded) {
    if (!loaded && hero.isConnected) hero.classList.add("no-img");
  });
}
function fadeIn(element) {
  if (!element.classList.contains("rv")) return; // is showing already
  if (element.classList.contains("card")) {
    // small stagger between neighbouring cards
    var index = Array.prototype.indexOf.call(
      element.parentNode.children,
      element,
    );
    element.style.setProperty("--rv-delay", Math.min(index, 5) * 80 + "ms"); // (used in css/style.css)
  }
  element.classList.add("shown");
}
function fadeOut(element) {
  if (!element.classList.contains("rv")) {
    // fully faded in earlier (see fadeDone): put the classes back, so there is something to fade from
    element.classList.add("rv", "shown");
    void element.offsetWidth;
  }
  element.classList.remove("shown");
}
// Once faded in, an element drops the classes, so its own transitions (e.g. hover) work as normal.
function fadeDone(event) {
  var element = event.currentTarget;
  if (event.target !== element || !element.classList.contains("shown")) return;
  element.classList.remove("rv", "shown");
}
// galleries_ready = promise: the photo mosaics are in place (until then their photos have no position to watch).
// with_page = the page itself is fading in: what is on the screen then appears together with the page (see zoomCard and zoomPage),
// instead of each part sliding in by itself. origin_card = the card you are going back to, if any.
export function revealOnScroll(galleries_ready, with_page, origin_card) {
  if (observer) observer.disconnect();
  var token = ++reveal_token;
  if (reduce_motion || !("IntersectionObserver" in window)) return;
  var app = byId("app"),
    background = app.querySelector(".hero-bg"),
    elements = app.querySelectorAll(REVEAL);
  // Hide everything before measuring anything: measuring makes the browser settle on how the page looks now,
  // and the elements would then fade out from fully visible instead of starting hidden.
  elements.forEach(function (element) {
    element.classList.add("rv");
    element.addEventListener("transitionend", fadeDone);
  });
  if (with_page) window.scrollTo(0, startPosition(origin_card)); // before it is decided what is on the screen
  var started = Date.now();
  function showWithPage(element) {
    var top = element.getBoundingClientRect().top;
    if (top < window.innerHeight * 0.9) element.classList.remove("rv");
  }
  // Elements fade out just before they are gone: at the bottom of the screen, or under the menu bar at the top.
  var menu_bar = document.querySelector("header"),
    top_margin = (menu_bar ? menu_bar.offsetHeight : 0) + 40;
  var current_observer = (observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) fadeIn(entry.target);
        else fadeOut(entry.target);
      });
    },
    { threshold: 0.01, rootMargin: "-" + top_margin + "px 0px -8% 0px" },
  ));
  // The banner photo and its text start fading together, once the photo is ready.
  var banner_ready = background
    ? preload(background.getAttribute("data-src"))
    : null; // (same promise guardHero() uses)
  // With a still image to show instead, don't keep the banner empty for long because of a video that won't load.
  if (banner_ready && background.getAttribute("data-still"))
    banner_ready = Promise.race([
      banner_ready,
      new Promise(function (resolve) {
        setTimeout(resolve, STUCK_MS + 300);
      }),
    ]);
  elements.forEach(function (element) {
    var show = function () {
      if (token !== reveal_token) return;
      // (photos that arrive after the page has started to appear fade in by themselves)
      if (with_page && Date.now() - started < ZOOM_MS * FADE_START)
        showWithPage(element);
      current_observer.observe(element);
    };
    if (
      banner_ready &&
      (element === background || element.matches(".hero .cap"))
    ) {
      banner_ready.then(show);
    } else if (element.matches(".pf-gallery figure")) {
      galleries_ready.then(show);
    } else show();
  });
}

// ---------- still image for banner videos that don't play ----------
var STUCK_MS = 3000; // a video that hasn't started after this long counts as not playing
// Marks a video's slide as not playing (or playing after all), if there is a still image to show instead.
function setStuck(video, stuck) {
  var slide = video.closest(".hero-slide"),
    background = video.closest(".hero-bg");
  if (!slide || !background || !background.getAttribute("data-still")) return;
  slide.classList.toggle("stuck", stuck);
  showStill(background);
}
// The still image is visible while the current slide is a video that isn't playing.
function showStill(background) {
  var url = background.getAttribute("data-still"),
    is_stuck = !!background.querySelector(".hero-slide.on.stuck");
  if (!is_stuck) return background.classList.remove("still-on");
  // (downloaded only when it is needed)
  preload(url).then(function (loaded) {
    if (!loaded || !background.querySelector(".hero-slide.on.stuck")) return;
    background.querySelector(".hero-still").style.backgroundImage = cssUrl(url);
    background.classList.add("still-on");
  });
}
var moved_at = new WeakMap(); // when each video was last seen moving
function watchVideo(video) {
  video.addEventListener("error", function () {
    setStuck(video, true);
  });
  // "playing" is not enough: the picture must really be moving.
  video.addEventListener("timeupdate", function () {
    if (video.paused || video.currentTime <= 0.05) return;
    moved_at.set(video, Date.now());
    if (video.closest(".stuck")) setStuck(video, false);
  });
}

// ---------- banner slideshow (crossfade) ----------
function playVideo(video, from_start) {
  if (from_start && video.currentTime >= 0.05) video.currentTime = 0; // (a seek to 0 on a video already there blanks its frame)
  var asked_at = Date.now();
  setTimeout(function () {
    if (video.closest(".hero-slide.on") && !(moved_at.get(video) >= asked_at))
      setStuck(video, true);
  }, STUCK_MS);
  var playing = video.play();
  if (playing && playing.catch)
    playing.catch(function (error) {
      // The browser may refuse (e.g. an iPhone in Low Power Mode). Try again when the visitor touches the page.
      if (!error || error.name !== "NotAllowedError") return;
      setStuck(video, true);
      playOnTouch(video);
    });
}
function playOnTouch(video) {
  function retry() {
    document.removeEventListener("touchend", retry);
    document.removeEventListener("click", retry);
    if (video.isConnected && video.paused && video.closest(".hero-slide.on"))
      playVideo(video, false);
  }
  document.addEventListener("touchend", retry);
  document.addEventListener("click", retry);
}
// A video that has played to its end sits on its last frame. Before its slide fades in, wind it back
// to the start and wait until the first frame is ready, or the visitor sees the frozen last frame
// (or nothing) for a moment before the video starts.
var EVENTS = ["seeked", "loadeddata", "canplay"];
function rewind(video) {
  return new Promise(function (resolve) {
    if (!video) return resolve();
    var timeout = setTimeout(finish, 2000);
    function ready() {
      return (
        video.currentTime < 0.05 && !video.seeking && video.readyState >= 2
      );
    }
    function check() {
      if (ready()) finish();
    }
    function finish() {
      clearTimeout(timeout);
      EVENTS.forEach(function (event_name) {
        video.removeEventListener(event_name, check);
      });
      resolve();
    }
    EVENTS.forEach(function (event_name) {
      video.addEventListener(event_name, check);
    });
    video.preload = "auto";
    video.pause();
    if (video.currentTime >= 0.05) video.currentTime = 0;
    check();
  });
}
// How long until the current slide should start fading out, in ms (0 or less = now). A video starts to fade
// while its last moments are still playing, so it never stands still on its final frame.
var FADE_MS = 1200, // the same as the opacity transition of .hero-slide in css/style.css
  TICK_MS = 100; // how often the slideshow checks the time
function timeLeft(video, waited, photo_ms) {
  if (video && video.closest(".stuck")) return photo_ms - waited; // the still image is showing
  if (video && video.ended) return 0;
  if (!video || video.paused) return photo_ms - waited; // a photo, or a video the browser refused to play
  if (waited > 120000) return 0; // a stuck or very long video: move on after 2 minutes
  if (!isFinite(video.duration)) return Infinity; // length unknown: wait until it has ended
  return Math.max(
    (video.duration - video.currentTime) * 1000 - FADE_MS - TICK_MS,
    FADE_MS - waited, // (a very short video at least gets to fade in)
  );
}
var slide_timer = null,
  slide_generation = 0;
export function startSlides() {
  clearInterval(slide_timer);
  slide_timer = null;
  var generation = ++slide_generation,
    app = byId("app"),
    background = app.querySelector(".hero-bg");
  var slides = app.querySelectorAll(".hero-slide");
  // Banner videos: muted, and still (first frame only) for visitors who ask for less motion.
  if (!background) return;
  // The first photo starts its slow zoom as soon as it is on screen.
  preload(slides[0].getAttribute("data-src")).then(function () {
    if (generation === slide_generation) slides[0].classList.remove("init");
  });
  background.querySelectorAll("video").forEach(function (video) {
    video.muted = true;
    watchVideo(video);
    if (reduce_motion) setStuck(video, true);
    video.loop = slides.length < 2; // in a slideshow a video plays through once, then the banner moves on
    if (reduce_motion || !video.closest(".hero-slide.on")) video.pause();
    else playVideo(video, false);
  });
  if (slides.length < 2 || reduce_motion) return;
  var seconds = parseFloat(background.getAttribute("data-interval"));
  seconds = seconds >= 2 ? Math.min(seconds, 60) : 5;
  var count = slides.length,
    current_index = 0,
    next_index = 1,
    busy = false,
    warmed = false, // the next slide's video has been made ready
    shown_at = 0; // when the current slide came up
  preload(slides[0].getAttribute("data-src")).then(function () {
    // start counting once the first photo is up
    if (generation !== slide_generation) return;
    for (var index = 1; index < count; index++)
      preload(slides[index].getAttribute("data-src")); // warm the cache for the rest
    shown_at = Date.now();
    slide_timer = setInterval(function () {
      if (generation !== slide_generation) return clearInterval(slide_timer);
      if (document.hidden || busy) return;
      var waited = Date.now() - shown_at;
      var remaining = timeLeft(
        slides[current_index].querySelector("video"),
        waited,
        seconds * 1000,
      );
      if (remaining > 0) {
        // Get the next video ready a few seconds ahead (but not while it may still be fading out itself).
        if (!warmed && remaining < 5000 && waited > 1500) {
          warmed = true;
          rewind(slides[next_index].querySelector("video"));
        }
        return;
      }
      busy = true;
      var target = next_index;
      preload(slides[target].getAttribute("data-src")).then(function (loaded) {
        if (generation !== slide_generation) {
          busy = false;
          return;
        }
        next_index = (target + 1) % count; // (a slide that fails to load is skipped)
        var video = slides[target].querySelector("video");
        if (!loaded && !(video && background.getAttribute("data-still"))) {
          busy = false; // broken photo: skip it (a broken video is replaced by the still image, if there is one)
          return;
        }
        return rewind(video).then(function () {
          busy = false;
          if (generation !== slide_generation) return;
          var previous_slide = slides[current_index];
          previous_slide.classList.remove("on");
          slides[target].classList.add("on");
          // If the last video didn't play, keep the still image up until this one does.
          if (video && (!loaded || previous_slide.classList.contains("stuck")))
            setStuck(video, true);
          showStill(background);
          if (video) playVideo(video, true);
          setTimeout(function () {
            // stop the old video once it has faded out, and wind it back ready for its next turn
            var previous_video = previous_slide.querySelector("video");
            if (previous_video && !previous_slide.classList.contains("on")) {
              previous_video.pause();
              previous_video.currentTime = 0;
            }
          }, 1400);
          current_index = target;
          shown_at = Date.now();
          warmed = false;
        });
      });
    }, TICK_MS);
  });
}

// Card photos fade in once loaded; until then (or if one fails) the card shows its plain colour.
export function cardPhotos() {
  document.querySelectorAll(".ph.photo img").forEach(function (image) {
    var showImage = function () {
      image.classList.add("on");
    };
    if (image.complete && image.naturalWidth) showImage();
    else image.onload = showImage;
  });
}
