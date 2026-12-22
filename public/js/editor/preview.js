// Change tracking, the status line, and the live preview of the site.
import { $ } from "./util.js";
import { DRAFT, PREVIEW_DELAY_MS } from "./schema.js";
import { ONLINE, ORIGINAL, data } from "./state.js";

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
export function sendPreview() {
  var w = $("pv").contentWindow;
  if (w) w.postMessage({ type: "site-preview", data: data }, location.origin);
}
export function status(msg) {
  var kb = Math.round(JSON.stringify(data).length / 1024);
  $("status").textContent =
    msg ||
    (isDirty() ? "Unsaved changes" : "Saved") +
      (ONLINE ? "" : " · data.js ≈ " + kb + " KB");
}
