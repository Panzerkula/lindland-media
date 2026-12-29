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
window.addEventListener("message", function (event) {
  if (event.origin !== location.origin) return; // never take content from other websites
  var message = event.data;
  if (message && message.type === "site-preview" && message.data) {
    var scroll_position = window.scrollY;
    if (
      typeof message.path === "string" &&
      message.path !== location.pathname
    ) {
      // the editor moved to something on another page (replaceState: the editor's back button must not step through these)
      try {
        history.replaceState(null, "", message.path);
        scroll_position = 0;
      } catch (error) {}
    }
    setData(message.data);
    renderShell();
    route(true);
    window.scrollTo(0, scroll_position);
  }
});

// index.html has already loaded the content with js/data.js (the server makes that file from the
// database on every visit). Only if that failed, ask the server once more.
if (window.SITE_DATA) start();
else
  fetch("/api/content", { cache: "no-store" })
    .then(function (response) {
      return response.ok
        ? response.json()
        : Promise.reject(new Error("No content"));
    })
    .then(function (content) {
      setData(content);
      start();
    });
