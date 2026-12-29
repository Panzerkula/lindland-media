// Motion and image loading: page swipe, fade-in while scrolling, banner slideshow, photo fade-in, gallery rows.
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
export function revealOnScroll() {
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
    if (
      banner_ready &&
      (element === background || element.matches(".hero .cap"))
    ) {
      banner_ready.then(function () {
        if (token === reveal_token) current_observer.observe(element);
      });
    } else current_observer.observe(element);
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
// Project photos sit in even rows: each one is as wide as its own proportions need, so rows fill the page width.
export function galleryLayout() {
  document.querySelectorAll(".pf-gallery img").forEach(function (image) {
    var figure = image.parentNode;
    var setProportions = function () {
      if (image.naturalWidth && image.naturalHeight)
        figure.style.setProperty(
          "--ar",
          (image.naturalWidth / image.naturalHeight).toFixed(3),
        );
    };
    if (image.complete) setProportions();
    else image.addEventListener("load", setProportions);
  });
}
