// Photo viewer: click a project photo to flip through all of them, full size.
import { D } from "./state.js";
import { $, esc } from "./dom.js";
import { preload } from "./effects.js";

var lb = null,
  lbItems = [],
  lbAt = 0,
  lbFrom = null,
  lbToken = 0;
function lbBuild() {
  lb = document.createElement("div");
  lb.id = "lb";
  lb.setAttribute("role", "dialog");
  lb.setAttribute("aria-modal", "true");
  lb.setAttribute("aria-label", D.ui.viewerLabel);
  lb.innerHTML =
    '<div class="lb-stage"><img alt="" draggable="false"></div>' +
    '<button type="button" class="lb-x" aria-label="' +
    esc(D.ui.close) +
    '">\u00d7</button>' +
    '<button type="button" class="lb-nav lb-prev" aria-label="' +
    esc(D.ui.prevPhoto) +
    '">\u2039</button>' +
    '<button type="button" class="lb-nav lb-next" aria-label="' +
    esc(D.ui.nextPhoto) +
    '">\u203a</button>' +
    '<div class="lb-cap" aria-live="polite"><span class="lb-n"></span><span class="lb-t"></span></div>';
  document.body.appendChild(lb);
  lb.querySelector(".lb-x").onclick = lbClose;
  lb.querySelector(".lb-prev").onclick = function () {
    lbGo(-1);
  };
  lb.querySelector(".lb-next").onclick = function () {
    lbGo(1);
  };
  // a click on the dark area (not on the photo or a button) closes it
  lb.addEventListener("click", function (e) {
    if (e.target === lb || e.target.classList.contains("lb-stage")) lbClose();
  });
  // keep the page behind from scrolling
  lb.addEventListener(
    "wheel",
    function (e) {
      e.preventDefault();
    },
    { passive: false },
  );
  // swipe left/right on touch screens
  var sx = 0,
    sy = 0,
    multi = false;
  lb.addEventListener(
    "touchstart",
    function (e) {
      multi = e.touches.length > 1;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    },
    { passive: true },
  );
  lb.addEventListener(
    "touchend",
    function (e) {
      if (multi || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - sx,
        dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
        lbGo(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
  document.addEventListener("keydown", function (e) {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") lbClose();
    else if (e.key === "ArrowRight") lbGo(1);
    else if (e.key === "ArrowLeft") lbGo(-1);
    else if (e.key === "Tab") {
      // keep keyboard focus inside the viewer
      var b = Array.prototype.filter.call(
        lb.querySelectorAll("button"),
        function (x) {
          return x.offsetParent !== null;
        },
      );
      var i = b.indexOf(document.activeElement);
      e.preventDefault();
      b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus();
      return;
    } else if (e.key === " " || e.key === "Spacebar") {
      if (document.activeElement.tagName !== "BUTTON") e.preventDefault();
      return;
    } else return;
    e.preventDefault();
  });
}
// Show photo number i. The full uploaded file is used, scaled down only to fit the window.
function lbShow(i) {
  var n = lbItems.length;
  lbAt = (i + n) % n;
  var it = lbItems[lbAt],
    im = lb.querySelector(".lb-stage img"),
    token = ++lbToken;
  lb.classList.add("loading");
  lb.querySelector(".lb-n").textContent = n > 1 ? lbAt + 1 + " / " + n : "";
  lb.querySelector(".lb-t").textContent = it.caption;
  lb.querySelector(".lb-cap").classList.toggle("empty", !it.caption && n < 2);
  var show = function () {
    if (token !== lbToken) return;
    im.alt = it.caption || "";
    im.src = it.src;
    lb.classList.remove("loading");
  };
  preload(it.src).then(show); // swap once the file is ready, so the old photo fades out cleanly
  if (n > 1) {
    preload(lbItems[(lbAt + 1) % n].src); // warm up the neighbours
    preload(lbItems[(lbAt + n - 1) % n].src);
  }
}
function lbGo(d) {
  if (lbItems.length > 1) lbShow(lbAt + d);
}
function lbOpen(items, i) {
  if (!lb) lbBuild();
  lbItems = items;
  lbFrom = document.activeElement;
  lb.classList.toggle("single", items.length < 2);
  lb.classList.add("open");
  lbShow(i);
  lb.querySelector(".lb-x").focus();
}
export function lbClose() {
  if (!lb || !lb.classList.contains("open")) return;
  lbToken++;
  lb.classList.remove("open");
  lb.querySelector(".lb-stage img").removeAttribute("src");
  if (lbFrom && document.body.contains(lbFrom)) lbFrom.focus();
  lbFrom = null;
}
var FIG = ".pf-gallery figure, .pf-cards figure.card"; // everything that opens the viewer
export function galleryClicks() {
  var app = $("app");
  var open = function (fig) {
    var figs = Array.prototype.slice.call(
      fig.parentNode.querySelectorAll("figure"),
    );
    lbOpen(
      figs.map(function (f) {
        var c = f.querySelector("figcaption");
        return {
          // (a card can name another file for the viewer, see cardImage() in views.js)
          src:
            f.getAttribute("data-full") ||
            f.querySelector("img").getAttribute("src"),
          caption: c ? c.textContent : f.getAttribute("data-caption") || "",
        };
      }),
      figs.indexOf(fig),
    );
  };
  app.addEventListener("click", function (e) {
    var f = e.target.closest && e.target.closest(FIG);
    if (f) open(f);
  });
  app.addEventListener("keydown", function (e) {
    var f = e.target.closest && e.target.closest(FIG);
    if (f && e.target === f && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      open(f);
    }
  });
}
