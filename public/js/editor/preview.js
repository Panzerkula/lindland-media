// Change tracking, the status line, and the live preview of the site.
import { byId } from "./util.js";
import { DRAFT, PREVIEW_DELAY_MS } from "./schema.js";
import { is_online, saved_content, edited_content } from "./state.js";
import { previewPath } from "./screens.js";

var timer; // waits for typing to pause before updating the preview
export function isDirty() {
  return JSON.stringify(edited_content) !== JSON.stringify(saved_content);
}

// ---- change handling ----
export function changed() {
  clearTimeout(timer);
  timer = setTimeout(function () {
    try {
      localStorage.setItem(DRAFT, JSON.stringify(edited_content));
    } catch (error) {}
    sendPreview();
    status();
  }, PREVIEW_DELAY_MS);
}
// The preview follows the screen being edited: it is told which page to show whenever that changes.
// (In between it stays where you clicked to in the preview itself.)
var last_path = "";
export function sendPreview() {
  var preview_window = byId("pv").contentWindow;
  if (!preview_window || !edited_content) return;
  var path = previewPath(),
    message = { type: "site-preview", data: edited_content };
  if (path && path !== last_path) message.path = last_path = path;
  preview_window.postMessage(message, location.origin);
}
byId("pv").addEventListener("load", function () {
  last_path = "";
  sendPreview();
});

// ---- showing and hiding it ----
// On a big screen it sits next to the form, and the browser remembers whether you want it there.
// On a small one it slides in over the form, below the bar at the top (see .pv in admin.css), and starts closed.
var STORAGE_KEY = "site-editor-preview";
var small_screen = window.matchMedia("(max-width: 1000px)"); // same width as in admin.css
function togglePreview(is_open) {
  document.body.classList.toggle("no-pv", !is_open);
  document.body.classList.toggle("pv-open", is_open);
  byId("pvbtn").textContent = is_open ? "Hide preview" : "Show preview";
  byId("pvbtn").setAttribute("aria-expanded", is_open);
  // What is behind the preview can't be used meanwhile (this also closes the phone's keyboard).
  document.querySelectorAll("#form, .side").forEach(function (element) {
    element.inert = is_open && small_screen.matches;
  });
}
function startPreview() {
  if (small_screen.matches) return togglePreview(false);
  var saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch (error) {}
  // Until you choose, it is open on screens with room for it.
  togglePreview(saved ? saved === "on" : window.innerWidth >= 1200);
}
startPreview();
small_screen.addEventListener("change", startPreview); // e.g. a tablet turned sideways
byId("pvbtn").onclick = function () {
  var open = document.body.classList.contains("no-pv");
  togglePreview(open);
  if (small_screen.matches) return;
  try {
    localStorage.setItem(STORAGE_KEY, open ? "on" : "off");
  } catch (error) {}
};
// The bar at the top can be one or more lines high; the preview starts right below it.
var top_bar = document.querySelector(".top");
new ResizeObserver(function () {
  document.documentElement.style.setProperty(
    "--top-height",
    top_bar.offsetHeight + "px",
  );
}).observe(top_bar);

export function status(message) {
  var kilobytes = Math.round(JSON.stringify(edited_content).length / 1024);
  byId("status").classList.toggle("dirty", isDirty());
  byId("status").textContent =
    message ||
    (isDirty() ? "Unsaved changes" : "Saved") +
      (is_online ? "" : " - data.js about " + kilobytes + " KB");
}
