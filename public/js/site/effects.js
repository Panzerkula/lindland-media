// Motion and image loading: page swipe, fade-in while scrolling, banner slideshow, photo fade-in, gallery rows.
import { $, cssUrl, reduceMotion } from "./dom.js";
import { isVideo } from "./templates.js";

// Swipe direction between pages follows the order of the menu.
// Moving to a page further right in the menu: new content slides in from the right (and vice versa).
// To flip it, change SWIPE_FLIP to true.
var SWIPE_FLIP = false;
export function swipe(dir) {
  var m = $("app");
  m.classList.remove("in-right", "in-left");
  void m.offsetWidth; // restart the animation
  m.classList.add(dir > 0 !== SWIPE_FLIP ? "in-right" : "in-left");
  m.addEventListener("animationend", function done() {
    m.classList.remove("in-right", "in-left");
    m.removeEventListener("animationend", done);
  });
}

// ---------- fade in from the left while scrolling, and back out when leaving the screen ----------
var REVEAL =
  ".hero .cap, .hero-bg, .pf-cover, .pf-body p, .pf-video, .pf-gallery figure, section .w > h1, section .w > h2, section .w > p, .card, .two .ph, .two .x, .quotes";
var io = null,
  revealToken = 0;
// Resolves true when an image is downloaded and decoded, false if it fails or takes longer than 4 s.
// Successful loads are remembered; failures are retried next time.
var preloaded = {};
export function preload(url) {
  if (preloaded[url]) return preloaded[url];
  if (isVideo(url))
    // A video counts as ready once its first frame is known (the browser fetches the rest as it plays).
    return (preloaded[url] = new Promise(function (resolve) {
      var v = document.createElement("video"),
        t = setTimeout(function () {
          done(false);
        }, 8000),
        grace;
      function done(ok) {
        clearTimeout(t);
        clearTimeout(grace);
        v.onloadedmetadata = v.onloadeddata = v.onerror = null; // (emptying the element below would otherwise count as an error)
        if (!ok) delete preloaded[url];
        v.removeAttribute("src");
        v.load();
        resolve(ok);
      }
      v.preload = "metadata";
      v.muted = true;
      v.onloadeddata = function () {
        done(true);
      };
      // iPhones and iPads never fetch a frame for a video that isn't playing, so "loadeddata" doesn't come there.
      // Knowing the video's size and length is enough: give the first frame a moment, then carry on.
      v.onloadedmetadata = function () {
        grace = setTimeout(function () {
          done(true);
        }, 700);
      };
      v.onerror = function () {
        done(false);
      };
      v.src = url;
    }));
  return (preloaded[url] = new Promise(function (resolve) {
    var im = new Image(),
      t = setTimeout(function () {
        finish(false);
      }, 4000);
    function finish(ok) {
      clearTimeout(t);
      if (!ok) delete preloaded[url];
      resolve(ok);
    }
    im.onload = function () {
      (im.decode ? im.decode() : Promise.resolve()).then(
        function () {
          finish(true);
        },
        function () {
          finish(true);
        },
      );
    };
    im.onerror = function () {
      finish(false);
    };
    im.src = url;
  }));
}
// The banner shows only the page background while its photo loads. If the photo can't be loaded,
// fall back to the blue gradient so the white banner text stays readable.
export function guardHero() {
  var bg = $("app").querySelector(".hero-bg");
  if (!bg) return;
  var hero = bg.parentNode.parentNode;
  preload(bg.getAttribute("data-src")).then(function (ok) {
    if (!ok && hero.isConnected) hero.classList.add("no-img");
  });
}
function fadeIn(el) {
  if (el.classList.contains("card")) {
    // small stagger between neighbouring cards
    var i = Array.prototype.indexOf.call(el.parentNode.children, el);
    el.style.setProperty("--rv-delay", Math.min(i, 5) * 80 + "ms"); // (used in css/style.css)
  }
  el.classList.add("shown");
}
function fadeOut(el) {
  if (!el.classList.contains("rv")) {
    // fully faded in earlier (see fadeDone): put the classes back, so there is something to fade from
    el.classList.add("rv", "shown");
    void el.offsetWidth;
  }
  el.classList.remove("shown");
}
// Once faded in, an element drops the classes, so its own transitions (e.g. hover) work as normal.
function fadeDone(e) {
  var el = e.currentTarget;
  if (e.target !== el || !el.classList.contains("shown")) return;
  el.classList.remove("rv", "shown");
}
export function reveal() {
  if (io) io.disconnect();
  var token = ++revealToken;
  if (reduceMotion || !("IntersectionObserver" in window)) return;
  var app = $("app"),
    bg = app.querySelector(".hero-bg"),
    els = app.querySelectorAll(REVEAL);
  // Hide everything before measuring anything: measuring makes the browser settle on how the page looks now,
  // and the elements would then fade out from fully visible instead of starting hidden.
  els.forEach(function (el) {
    el.classList.add("rv");
    el.addEventListener("transitionend", fadeDone);
  });
  // Elements fade out just before they are gone: at the bottom of the screen, or under the menu bar at the top.
  var bar = document.querySelector("header"),
    top = (bar ? bar.offsetHeight : 0) + 40;
  var obs = (io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) fadeIn(en.target);
        else fadeOut(en.target);
      });
    },
    { threshold: 0.01, rootMargin: "-" + top + "px 0px -8% 0px" },
  ));
  // The banner photo and its text start fading together, once the photo is ready.
  var gate = bg ? preload(bg.getAttribute("data-src")) : null; // (same promise guardHero() uses)
  // With a still image to show instead, don't keep the banner empty for long because of a video that won't load.
  if (gate && bg.getAttribute("data-still"))
    gate = Promise.race([
      gate,
      new Promise(function (resolve) {
        setTimeout(resolve, STUCK_MS + 300);
      }),
    ]);
  els.forEach(function (el) {
    if (gate && (el === bg || el.matches(".hero .cap"))) {
      gate.then(function () {
        if (token === revealToken) obs.observe(el);
      });
    } else obs.observe(el);
  });
}

// ---------- still image for banner videos that don't play ----------
var STUCK_MS = 3000; // a video that hasn't started after this long counts as not playing
// Marks a video's slide as not playing (or playing after all), if there is a still image to show instead.
function setStuck(v, stuck) {
  var slide = v.closest(".hero-slide"),
    bg = v.closest(".hero-bg");
  if (!slide || !bg || !bg.getAttribute("data-still")) return;
  slide.classList.toggle("stuck", stuck);
  showStill(bg);
}
// The still image is visible while the current slide is a video that isn't playing.
function showStill(bg) {
  var url = bg.getAttribute("data-still"),
    on = !!bg.querySelector(".hero-slide.on.stuck");
  if (!on) return bg.classList.remove("still-on");
  // (downloaded only when it is needed)
  preload(url).then(function (ok) {
    if (!ok || !bg.querySelector(".hero-slide.on.stuck")) return;
    bg.querySelector(".hero-still").style.backgroundImage = cssUrl(url);
    bg.classList.add("still-on");
  });
}
var movedAt = new WeakMap(); // when each video was last seen moving
function watchVideo(v) {
  v.addEventListener("error", function () {
    setStuck(v, true);
  });
  // "playing" is not enough: the picture must really be moving.
  v.addEventListener("timeupdate", function () {
    if (v.paused || v.currentTime <= 0.05) return;
    movedAt.set(v, Date.now());
    if (v.closest(".stuck")) setStuck(v, false);
  });
}

// ---------- banner slideshow (crossfade) ----------
function playVideo(v, fromStart) {
  if (fromStart && v.currentTime >= 0.05) v.currentTime = 0; // (a seek to 0 on a video already there blanks its frame)
  var asked = Date.now();
  setTimeout(function () {
    if (v.closest(".hero-slide.on") && !(movedAt.get(v) >= asked))
      setStuck(v, true);
  }, STUCK_MS);
  var p = v.play();
  if (p && p.catch)
    p.catch(function (e) {
      // The browser may refuse (e.g. an iPhone in Low Power Mode). Try again when the visitor touches the page.
      if (!e || e.name !== "NotAllowedError") return;
      setStuck(v, true);
      playOnTouch(v);
    });
}
function playOnTouch(v) {
  function retry() {
    document.removeEventListener("touchend", retry);
    document.removeEventListener("click", retry);
    if (v.isConnected && v.paused && v.closest(".hero-slide.on"))
      playVideo(v, false);
  }
  document.addEventListener("touchend", retry);
  document.addEventListener("click", retry);
}
// A video that has played to its end sits on its last frame. Before its slide fades in, wind it back
// to the start and wait until the first frame is ready, or the visitor sees the frozen last frame
// (or nothing) for a moment before the video starts.
var EVENTS = ["seeked", "loadeddata", "canplay"];
function rewind(v) {
  return new Promise(function (done) {
    if (!v) return done();
    var t = setTimeout(finish, 2000);
    function ready() {
      return v.currentTime < 0.05 && !v.seeking && v.readyState >= 2;
    }
    function check() {
      if (ready()) finish();
    }
    function finish() {
      clearTimeout(t);
      EVENTS.forEach(function (e) {
        v.removeEventListener(e, check);
      });
      done();
    }
    EVENTS.forEach(function (e) {
      v.addEventListener(e, check);
    });
    v.preload = "auto";
    v.pause();
    if (v.currentTime >= 0.05) v.currentTime = 0;
    check();
  });
}
// How long until the current slide should start fading out, in ms (0 or less = now). A video starts to fade
// while its last moments are still playing, so it never stands still on its final frame.
var FADE_MS = 1200, // the same as the opacity transition of .hero-slide in css/style.css
  TICK_MS = 100; // how often the slideshow checks the time
function timeLeft(video, waited, photoMs) {
  if (video && video.closest(".stuck")) return photoMs - waited; // the still image is showing
  if (video && video.ended) return 0;
  if (!video || video.paused) return photoMs - waited; // a photo, or a video the browser refused to play
  if (waited > 120000) return 0; // a stuck or very long video: move on after 2 minutes
  if (!isFinite(video.duration)) return Infinity; // length unknown: wait until it has ended
  return Math.max(
    (video.duration - video.currentTime) * 1000 - FADE_MS - TICK_MS,
    FADE_MS - waited, // (a very short video at least gets to fade in)
  );
}
var slideTimer = null,
  slideGen = 0;
export function startSlides() {
  clearInterval(slideTimer);
  slideTimer = null;
  var gen = ++slideGen,
    app = $("app"),
    bg = app.querySelector(".hero-bg");
  var slides = app.querySelectorAll(".hero-slide");
  // Banner videos: muted, and still (first frame only) for visitors who ask for less motion.
  if (!bg) return;
  // The first photo starts its slow zoom as soon as it is on screen.
  preload(slides[0].getAttribute("data-src")).then(function () {
    if (gen === slideGen) slides[0].classList.remove("init");
  });
  bg.querySelectorAll("video").forEach(function (v) {
    v.muted = true;
    watchVideo(v);
    if (reduceMotion) setStuck(v, true);
    v.loop = slides.length < 2; // in a slideshow a video plays through once, then the banner moves on
    if (reduceMotion || !v.closest(".hero-slide.on")) v.pause();
    else playVideo(v, false);
  });
  if (slides.length < 2 || reduceMotion) return;
  var secs = parseFloat(bg.getAttribute("data-interval"));
  secs = secs >= 2 ? Math.min(secs, 60) : 5;
  var n = slides.length,
    cur = 0,
    want = 1,
    busy = false,
    warmed = false, // the next slide's video has been made ready
    shownAt = 0; // when the current slide came up
  preload(slides[0].getAttribute("data-src")).then(function () {
    // start counting once the first photo is up
    if (gen !== slideGen) return;
    for (var i = 1; i < n; i++) preload(slides[i].getAttribute("data-src")); // warm the cache for the rest
    shownAt = Date.now();
    slideTimer = setInterval(function () {
      if (gen !== slideGen) return clearInterval(slideTimer);
      if (document.hidden || busy) return;
      var waited = Date.now() - shownAt;
      var left = timeLeft(
        slides[cur].querySelector("video"),
        waited,
        secs * 1000,
      );
      if (left > 0) {
        // Get the next video ready a few seconds ahead (but not while it may still be fading out itself).
        if (!warmed && left < 5000 && waited > 1500) {
          warmed = true;
          rewind(slides[want].querySelector("video"));
        }
        return;
      }
      busy = true;
      var target = want;
      preload(slides[target].getAttribute("data-src")).then(function (ok) {
        if (gen !== slideGen) {
          busy = false;
          return;
        }
        want = (target + 1) % n; // (a slide that fails to load is skipped)
        var v = slides[target].querySelector("video");
        if (!ok && !(v && bg.getAttribute("data-still"))) {
          busy = false; // broken photo: skip it (a broken video is replaced by the still image, if there is one)
          return;
        }
        return rewind(v).then(function () {
          busy = false;
          if (gen !== slideGen) return;
          var prev = slides[cur];
          prev.classList.remove("on");
          slides[target].classList.add("on");
          // If the last video didn't play, keep the still image up until this one does.
          if (v && (!ok || prev.classList.contains("stuck"))) setStuck(v, true);
          showStill(bg);
          if (v) playVideo(v, true);
          setTimeout(function () {
            // stop the old video once it has faded out, and wind it back ready for its next turn
            var pv = prev.querySelector("video");
            if (pv && !prev.classList.contains("on")) {
              pv.pause();
              pv.currentTime = 0;
            }
          }, 1400);
          cur = target;
          shownAt = Date.now();
          warmed = false;
        });
      });
    }, TICK_MS);
  });
}

// Card photos fade in once loaded; until then (or if one fails) the card shows its plain colour.
export function cardPhotos() {
  document.querySelectorAll(".ph.photo img").forEach(function (im) {
    var ok = function () {
      im.classList.add("on");
    };
    if (im.complete && im.naturalWidth) ok();
    else im.onload = ok;
  });
}
// Project photos sit in even rows: each one is as wide as its own proportions need, so rows fill the page width.
export function galleryLayout() {
  document.querySelectorAll(".pf-gallery img").forEach(function (im) {
    var fig = im.parentNode;
    var set = function () {
      if (im.naturalWidth && im.naturalHeight)
        fig.style.setProperty(
          "--ar",
          (im.naturalWidth / im.naturalHeight).toFixed(3),
        );
    };
    if (im.complete) set();
    else im.addEventListener("load", set);
  });
}
