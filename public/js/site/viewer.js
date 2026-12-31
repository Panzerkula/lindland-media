// Photo viewer: click a project photo to flip through all of them, full size.
import { site_content } from "./state.js";
import { byId, escapeHtml } from "./dom.js";
import { preload } from "./effects.js";
import { photoSize, photoUrl } from "./photos.js";

var viewer = null,
  viewer_photos = [],
  current_index = 0,
  opened_from = null,
  load_token = 0;
function buildViewer() {
  viewer = document.createElement("div");
  viewer.id = "lb";
  viewer.setAttribute("role", "dialog");
  viewer.setAttribute("aria-modal", "true");
  viewer.setAttribute("aria-label", site_content.ui.viewerLabel);
  viewer.innerHTML =
    '<div class="lb-stage"><img alt="" draggable="false"></div>' +
    '<button type="button" class="lb-x" aria-label="' +
    escapeHtml(site_content.ui.close) +
    '">\u00d7</button>' +
    '<button type="button" class="lb-nav lb-prev" aria-label="' +
    escapeHtml(site_content.ui.prevPhoto) +
    '">\u2039</button>' +
    '<button type="button" class="lb-nav lb-next" aria-label="' +
    escapeHtml(site_content.ui.nextPhoto) +
    '">\u203a</button>' +
    '<div class="lb-cap" aria-live="polite"><span class="lb-n"></span><span class="lb-t"></span></div>';
  document.body.appendChild(viewer);
  viewer.querySelector(".lb-x").onclick = closeViewer;
  viewer.querySelector(".lb-prev").onclick = function () {
    stepPhoto(-1);
  };
  viewer.querySelector(".lb-next").onclick = function () {
    stepPhoto(1);
  };
  // a click on the dark area (not on the photo or a button) closes it
  viewer.addEventListener("click", function (event) {
    if (event.target === viewer || event.target.classList.contains("lb-stage"))
      closeViewer();
  });
  // keep the page behind from scrolling
  viewer.addEventListener(
    "wheel",
    function (event) {
      event.preventDefault();
    },
    { passive: false },
  );
  // swipe left/right on touch screens
  var start_x = 0,
    start_y = 0,
    multi_touch = false;
  viewer.addEventListener(
    "touchstart",
    function (event) {
      multi_touch = event.touches.length > 1;
      start_x = event.touches[0].clientX;
      start_y = event.touches[0].clientY;
    },
    { passive: true },
  );
  viewer.addEventListener(
    "touchend",
    function (event) {
      if (multi_touch || !event.changedTouches.length) return;
      var distance_x = event.changedTouches[0].clientX - start_x,
        distance_y = event.changedTouches[0].clientY - start_y;
      if (
        Math.abs(distance_x) > 50 &&
        Math.abs(distance_x) > Math.abs(distance_y) * 1.5
      )
        stepPhoto(distance_x < 0 ? 1 : -1);
    },
    { passive: true },
  );
  document.addEventListener("keydown", function (event) {
    if (!viewer.classList.contains("open")) return;
    if (event.key === "Escape") closeViewer();
    else if (event.key === "ArrowRight") stepPhoto(1);
    else if (event.key === "ArrowLeft") stepPhoto(-1);
    else if (event.key === "Tab") {
      // keep keyboard focus inside the viewer
      var buttons = Array.prototype.filter.call(
        viewer.querySelectorAll("button"),
        function (button) {
          return button.offsetParent !== null;
        },
      );
      var focused_index = buttons.indexOf(document.activeElement);
      event.preventDefault();
      buttons[
        (focused_index + (event.shiftKey ? buttons.length - 1 : 1)) %
          buttons.length
      ].focus();
      return;
    } else if (event.key === " " || event.key === "Spacebar") {
      if (document.activeElement.tagName !== "BUTTON") event.preventDefault();
      return;
    } else return;
    event.preventDefault();
  });
}
// Show the photo with this index, in full size (scaled down only to fit the window).
function showPhoto(index) {
  var count = viewer_photos.length;
  current_index = (index + count) % count;
  var photo = viewer_photos[current_index],
    image = viewer.querySelector(".lb-stage img"),
    token = ++load_token;
  viewer.classList.add("loading");
  viewer.querySelector(".lb-n").textContent =
    count > 1 ? current_index + 1 + " / " + count : "";
  viewer.querySelector(".lb-t").textContent = photo.caption;
  viewer
    .querySelector(".lb-cap")
    .classList.toggle("empty", !photo.caption && count < 2);
  var swapPhoto = function () {
    if (token !== load_token) return;
    image.alt = photo.caption || "";
    image.src = photo.src;
    viewer.classList.remove("loading");
  };
  preload(photo.src).then(swapPhoto); // swap once the file is ready, so the old photo fades out cleanly
  if (count > 1) {
    preload(viewer_photos[(current_index + 1) % count].src); // warm up the neighbours
    preload(viewer_photos[(current_index + count - 1) % count].src);
  }
}
function stepPhoto(step) {
  if (viewer_photos.length > 1) showPhoto(current_index + step);
}
function openViewer(items, index) {
  if (!viewer) buildViewer();
  viewer_photos = items;
  opened_from = document.activeElement;
  viewer.classList.toggle("single", items.length < 2);
  viewer.classList.add("open");
  showPhoto(index);
  viewer.querySelector(".lb-x").focus();
}
export function closeViewer() {
  if (!viewer || !viewer.classList.contains("open")) return;
  load_token++;
  viewer.classList.remove("open");
  viewer.querySelector(".lb-stage img").removeAttribute("src");
  if (opened_from && document.body.contains(opened_from)) opened_from.focus();
  opened_from = null;
}
var FIGURE_SELECTOR = ".pf-gallery figure"; // everything that opens the viewer
export function galleryClicks() {
  var openFigure = function (figure) {
    var figures = Array.prototype.slice.call(
      figure.parentNode.querySelectorAll("figure"),
    );
    openViewer(
      figures.map(function (item) {
        var caption = item.querySelector("figcaption");
        var url = item.querySelector("img").getAttribute("data-photo"),
          size = photoSize(url);
        return {
          src: size ? photoUrl(url, size.width) : url,
          caption: caption ? caption.textContent : "",
        };
      }),
      figures.indexOf(figure),
    );
  };
  // (on the document, because the page element is replaced when you go back: see liftPage in effects.js)
  document.addEventListener("click", function (event) {
    var figure = event.target.closest && event.target.closest(FIGURE_SELECTOR);
    if (figure) openFigure(figure);
  });
  document.addEventListener("keydown", function (event) {
    var figure = event.target.closest && event.target.closest(FIGURE_SELECTOR);
    if (
      figure &&
      event.target === figure &&
      (event.key === "Enter" || event.key === " ")
    ) {
      event.preventDefault();
      openFigure(figure);
    }
  });
}
