// Entry point of the public site: loads the content, then draws the page.
import { setData } from "./state.js";
import { renderShell, initMenu } from "./shell.js";
import { initTheme } from "./theme.js";
import { initRouter, route } from "./router.js";
import { galleryClicks } from "./viewer.js";

function start() {
  renderShell();
  galleryClicks();
  initTheme();
  initMenu();
  initRouter();
}

// Live preview: the editor (admin.html) sends draft content to this page.
window.addEventListener("message", function (e) {
  if (e.origin !== location.origin) return; // never take content from other websites
  var m = e.data;
  if (m && m.type === "site-preview" && m.data) {
    var y = window.scrollY;
    if (typeof m.path === "string" && m.path !== location.pathname) {
      // the editor moved to something on another page (replaceState: the editor's back button must not step through these)
      try {
        history.replaceState(null, "", m.path);
        y = 0;
      } catch (x) {}
    }
    setData(m.data);
    renderShell();
    route(true);
    window.scrollTo(0, y);
  }
});

// index.html has already loaded the content with js/data.js (the server makes that file from the
// database on every visit). Only if that failed, ask the server once more.
if (window.SITE_DATA) start();
else
  fetch("/api/content", { cache: "no-store" })
    .then(function (r) {
      return r.ok ? r.json() : Promise.reject(new Error("No content"));
    })
    .then(function (j) {
      setData(j);
      start();
    });
