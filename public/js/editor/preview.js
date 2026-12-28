// Change tracking, the status line, and the live preview of the site.
import { $ } from "./util.js";
import { DRAFT, PREVIEW_DELAY_MS } from "./schema.js";
import { ONLINE, ORIGINAL, data } from "./state.js";
import { previewPath } from "./screens.js";

var timer; // waits for typing to pause before updating the preview
export function isDirty() {
  return JSON.stringify(data) !== JSON.stringify(ORIGINAL);
}

// ---- change handling ----
export function changed() {
  clearTimeout(timer);
  timer = setTimeout(function () {
    try {
      localStorage.setItem(DRAFT, JSON.stringify(data));
    } catch (e) {}
    sendPreview();
    status();
  }, PREVIEW_DELAY_MS);
}
// The preview follows the screen being edited: it is told which page to show whenever that changes.
// (In between it stays where you clicked to in the preview itself.)
var lastPath = "";
export function sendPreview() {
  var w = $("pv").contentWindow;
  if (!w || !data) return;
  var path = previewPath(),
    msg = { type: "site-preview", data: data };
  if (path && path !== lastPath) msg.path = lastPath = path;
  w.postMessage(msg, location.origin);
}
$("pv").addEventListener("load", function () {
  lastPath = "";
  sendPreview();
});

// ---- showing and hiding it ----
var KEY = "site-editor-preview";
function togglePreview(on) {
  document.body.classList.toggle("no-pv", !on);
  $("pvbtn").textContent = on ? "Hide preview" : "Show preview";
  $("pvbtn").setAttribute("aria-expanded", on);
}
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch (e) {}
  // Until you choose, it is open on screens with room for it.
  togglePreview(saved ? saved === "on" : window.innerWidth >= 1200);
})();
$("pvbtn").onclick = function () {
  var on = document.body.classList.contains("no-pv");
  togglePreview(on);
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch (e) {}
};
export function status(msg) {
  var kb = Math.round(JSON.stringify(data).length / 1024);
  $("status").classList.toggle("dirty", isDirty());
  $("status").textContent =
    msg ||
    (isDirty() ? "Unsaved changes" : "Saved") +
      (ONLINE ? "" : " · data.js ≈ " + kb + " KB");
}
