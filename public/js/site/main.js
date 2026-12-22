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
  if (
    m &&
    m.type === "site-nav" &&
    typeof m.path === "string"
  ) {
    // editor: show another page
    try {
      history.pushState(null, "", m.path);
    } catch (x) {}
    route(true);
    return;
  }
  if (m && m.type === "site-preview" && m.data) {
    var y = window.scrollY;
    setData(m.data);
    renderShell();
    route(true);
    window.scrollTo(0, y);
  }
});

// Content comes from the server (/api/content). If that is unavailable
// (e.g. opened as a plain file), fall back to js/data.js.
var timeout = new Promise(function (_, rej) {
  setTimeout(rej, 4000);
});
Promise.race([
  fetch("/api/content", { cache: "no-store" }).then(function (r) {
    return r.ok ? r.json() : Promise.reject();
  }),
  timeout,
])
  .then(function (j) {
    if (j && typeof j === "object") setData(j);
  })
  .catch(function () {})
  .then(start);
