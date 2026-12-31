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

// ---------- opening a card: its outline grows until it is the new page ----------
// ---------- going back: the page shrinks into the card it was opened from ----------
var OPEN_MS = 560,
  BACK_MS = 620;
// What leaves and what appears fade at the same rate. These are parts of the time above:
var OPEN_FADE_END = 0.5; // opening: the new page is fully visible while it is still growing
var BACK_FADE_START = 0.35; // going back: the page starts to fade when it is well on its way to the card
var OPEN_EASING = "cubic-bezier(0.5, 0, 0.15, 1)",
  BACK_EASING = "cubic-bezier(0.3, 0, 0.2, 1)";
var SHAPE_STEPS = 24; // the shape is worked out for this many moments along the way
var LANDING_MS = 380; // the card's little bounce when the page has landed in it
var READY_MS = 200; // photos that are ready within this time appear together with the page
// ---------- going to the front page: like taking a step back ----------
// The page you leave gets a little smaller while the front page, which starts a little too big, settles behind it.
var HOME_MS = 600,
  HOME_FADE_END = 0.55, // (part of that time)
  PAGE_SCALE = 0.86, // how small the page you leave gets (also when a "back" link has no card to go to)
  HOME_SCALE = 1.07; // how big the front page starts
var HOME_EASING = "cubic-bezier(0.2, 0.6, 0.2, 1)";
var page_animations = [];

// Takes the page you are leaving out of the flow, but keeps it on screen, and puts an empty one in its place.
// (It isn't moved to another element: that would make embedded videos load again and flash.)
// Returns what growPage() and shrinkPage() need. Call it before the new page is drawn.
export function liftPage(clicked) {
  var old_page = byId("app"),
    place = old_page.getBoundingClientRect(),
    clicked_place = clicked.getBoundingClientRect(),
    new_page = document.createElement("main"),
    bar_height = document.querySelector("header").offsetHeight;
  old_page.appendChild(document.querySelector("body > footer").cloneNode(true));
  old_page.removeAttribute("id");
  old_page.className = "page-zoom";
  old_page.inert = true;
  old_page.style.top = place.top + "px";
  old_page.style.width = place.width + "px";
  new_page.id = "app";
  old_page.before(new_page);
  return {
    page: old_page,
    top: place.top,
    clicked_place: clicked_place,
    // the part of a page that is on the screen, below the menu bar: only this changes size, not the rest of a long page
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
// The movement of a page, whose top is at page_top on the screen, from filling the screen to having the place
// and shape of a card (or any other rectangle),
// and that of a plain sheet with the same shape.
function shapeSteps(seen, target, page_top) {
  var steps = { page: [], sheet: [] };
  for (var step = 0; step <= SHAPE_STEPS; step++) {
    var between = function (name) {
      return seen[name] + ((target[name] - seen[name]) * step) / SHAPE_STEPS;
    };
    var left = between("left"),
      top = between("top"),
      width = between("width"),
      height = between("height");
    // The page keeps its proportions and always fills the shape; what sticks out is cut off evenly.
    var scale = Math.max(width / seen.width, height / seen.height),
      cut_left = (seen.width - width / scale) / 2,
      cut_top = seen.top - page_top + (seen.height - height / scale) / 2,
      cut_right = cut_left + width / scale,
      cut_bottom = cut_top + height / scale;
    var corners = [
      [cut_left, cut_top],
      [cut_right, cut_top],
      [cut_right, cut_bottom],
      [cut_left, cut_bottom],
    ];
    steps.page.push({
      transform:
        "translate(" +
        (left - cut_left * scale) +
        "px, " +
        (top - page_top - cut_top * scale) +
        "px) scale(" +
        scale +
        ")",
      clipPath:
        "polygon(" +
        corners
          .map(function (corner) {
            return corner[0].toFixed(2) + "px " + corner[1].toFixed(2) + "px";
          })
          .join(", ") +
        ")",
    });
    steps.sheet.push({
      transform:
        "translate(" +
        left +
        "px, " +
        (top - seen.top) +
        "px) scale(" +
        width / seen.width +
        ", " +
        height / seen.height +
        ")",
    });
  }
  return steps;
}
// Runs an animation that keeps its last frame until everything is cleared away (see clearLifted).
function play(element, steps, duration, easing) {
  var animation = element.animate(steps, {
    duration: duration,
    easing: easing || "linear",
    fill: "both",
  });
  page_animations.push(animation);
  return animation;
}
export function growPage(lifted) {
  var page = byId("app"),
    footer = document.querySelector("body > footer"),
    page_top = page.getBoundingClientRect().top,
    steps = shapeSteps(lifted.seen, lifted.clicked_place, page_top),
    sheet = document.createElement("div");
  // The new page is on top this time, on a sheet of the background colour (a short page doesn't fill the whole shape).
  sheet.className = "page-zoom-sheet";
  sheet.style.top = lifted.seen.top + "px";
  sheet.style.width = lifted.seen.width + "px";
  page.before(sheet);
  document.body.classList.add("page-opening");
  play(page, steps.page.reverse(), OPEN_MS, OPEN_EASING);
  play(sheet, steps.sheet.reverse(), OPEN_MS, OPEN_EASING);
  var appear = [
      { opacity: 0 },
      { opacity: 1, offset: OPEN_FADE_END },
      { opacity: 1 },
    ],
    disappear = [
      { opacity: 1 },
      { opacity: 0, offset: OPEN_FADE_END },
      { opacity: 0 },
    ];
  play(page, appear, OPEN_MS);
  play(sheet, appear, OPEN_MS);
  play(lifted.page, disappear, OPEN_MS);
  // (the footer is not part of the growing page, so it waits until the page has reached it)
  play(
    footer,
    [{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }],
    OPEN_MS,
  ).onfinish = finishZoom;
}
// The same rectangle, but smaller, around the same middle.
function smaller(seen) {
  return {
    left: (seen.width * (1 - PAGE_SCALE)) / 2,
    top: seen.top + (seen.height * (1 - PAGE_SCALE)) / 2,
    width: seen.width * PAGE_SCALE,
    height: seen.height * PAGE_SCALE,
  };
}
export function stepBackHome(lifted) {
  var seen = lifted.seen,
    home = byId("app"),
    middle = seen.top + seen.height / 2,
    appear = [
      { opacity: 0 },
      { opacity: 1, offset: HOME_FADE_END },
      { opacity: 1 },
    ],
    disappear = [
      { opacity: 1 },
      { opacity: 0, offset: HOME_FADE_END },
      { opacity: 0 },
    ];
  document.documentElement.classList.add("going-home");
  // (both move around the middle of the screen)
  home.style.transformOrigin = "50% " + (middle - home.offsetTop) + "px";
  lifted.page.style.transformOrigin = "50% " + (middle - lifted.top) + "px";
  play(
    home,
    [{ transform: "scale(" + HOME_SCALE + ")" }, { transform: "scale(1)" }],
    HOME_MS,
    HOME_EASING,
  );
  play(
    lifted.page,
    [{ transform: "scale(1)" }, { transform: "scale(" + PAGE_SCALE + ")" }],
    HOME_MS,
    HOME_EASING,
  );
  play(home, appear, HOME_MS);
  play(document.querySelector("body > footer"), appear, HOME_MS);
  play(lifted.page, disappear, HOME_MS).onfinish = finishZoom;
}
export function shrinkPage(lifted, origin_card) {
  var seen = lifted.seen,
    target = smaller(seen);
  if (origin_card) {
    target = placeOf(origin_card);
    target.top -= window.scrollY;
  }
  var steps = shapeSteps(seen, target, lifted.top);
  play(lifted.page, steps.page, BACK_MS, BACK_EASING);
  var appear = [
      { opacity: 0 },
      { opacity: 0, offset: BACK_FADE_START },
      { opacity: 1 },
    ],
    disappear = [
      { opacity: 1 },
      { opacity: 1, offset: BACK_FADE_START },
      { opacity: 0 },
    ];
  play(byId("app"), appear, BACK_MS);
  play(document.querySelector("body > footer"), appear, BACK_MS);
  play(lifted.page, disappear, BACK_MS).onfinish = finishZoom;
  // The card gives way a little when the page lands in it. ("scale" by itself, so that it doesn't get in the way of
  // the card's own movements, which use "transform".)
  if (origin_card)
    origin_card.animate(
      [
        { scale: "1" },
        { scale: "1.025", offset: 0.4 },
        { scale: "0.996", offset: 0.75 },
        { scale: "1" },
      ],
      { duration: LANDING_MS, delay: BACK_MS * 0.7, easing: "ease-in-out" },
    );
}
function finishZoom() {
  clearLifted();
  startVideos();
}
// Loads the players of the embedded videos on the page.
export function startVideos() {
  byId("app")
    .querySelectorAll(".pf-video[data-src]")
    .forEach(function (player) {
      player.src = player.getAttribute("data-src");
      player.removeAttribute("data-src");
    });
}
export function clearLifted() {
  page_animations.forEach(function (animation) {
    animation.cancel();
  });
  page_animations = [];
  document.body.classList.remove("page-opening");
  document.documentElement.classList.remove("going-home");
  byId("app").style.transformOrigin = "";
  document
    .querySelectorAll(".page-zoom, .page-zoom-sheet")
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
// Resolves when a photo can be shown (or can't be loaded). The browser starts loading it when it is almost in view.
function photoLoaded(image) {
  return new Promise(function (resolve) {
    if (image.complete && image.getAttribute("src")) return resolve();
    image.addEventListener("load", resolve);
    image.addEventListener("error", resolve);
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
// zoom = set when a card is being opened or you are going back: the page itself is fading in, so what is on the screen
// appears together with it (see growPage and shrinkPage) instead of each part sliding in by itself.
// zoom.is_opening = a card is being opened; zoom.origin_card = the card you are going back to, if any.
export function revealOnScroll(galleries_ready, zoom) {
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
  if (zoom) window.scrollTo(0, startPosition(zoom.origin_card)); // before it is decided what is on the screen
  var started = Date.now();
  function onScreen(element) {
    // (placeOf, because the page itself may be small or moving at the moment)
    return placeOf(element).top - window.scrollY < window.innerHeight * 0.9;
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
  // While a page grows out of a card it is small and cut to shape, so what is on the screen can't be told until it is done.
  var grown =
    zoom && zoom.is_opening
      ? new Promise(function (resolve) {
          setTimeout(resolve, OPEN_MS + 40);
        })
      : null;
  function watch(element) {
    if (!grown) return current_observer.observe(element);
    grown.then(function () {
      if (token === reveal_token) current_observer.observe(element);
    });
  }
  elements.forEach(function (element) {
    var show = function () {
      if (token !== reveal_token) return;
      if (zoom && onScreen(element)) {
        if (Date.now() - started < READY_MS) element.classList.remove("rv");
        else fadeIn(element); // a photo that arrives after the page has started to appear fades in by itself
      }
      watch(element);
    };
    if (
      banner_ready &&
      (element === background || element.matches(".hero .cap"))
    ) {
      banner_ready.then(show);
    } else if (element.matches(".pf-gallery figure")) {
      galleries_ready
        .then(function () {
          return photoLoaded(element.querySelector("img"));
        })
        .then(show);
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
