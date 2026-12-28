// Which page is showing: reads the address, draws the page, and keeps links inside the site from reloading it.
import { D, setFromHome } from "./state.js";
import { $, phoneQuery } from "./dom.js";
import { slugs, findCard } from "./slugs.js";
import { views, notFoundView } from "./views.js";
import { heroDiffers } from "./templates.js";
import { setMenu } from "./shell.js";
import { lbClose } from "./viewer.js";
import { bindForm } from "./contact.js";
import {
  swipe,
  reveal,
  guardHero,
  cardPhotos,
  galleryLayout,
  startSlides,
} from "./effects.js";
import { startQuotes } from "./quotes.js";

var prevIdx = -1,
  lastId = "",
  lastKey = "";

export function route(skipFx) {
  lbClose();
  setMenu(false);
  var parts = location.pathname.split("/").filter(Boolean),
    id = parts[0] || "hjem",
    param = "";
  try {
    param = decodeURIComponent(parts.slice(1).join("/"));
  } catch (e) {}
  if (parts[parts.length - 1] === "index.html") {
    id = "hjem"; // the site opened as a plain file
    param = "";
  }
  // Pages without sub-pages: /kontakt/noe does not exist either.
  var found =
    Object.prototype.hasOwnProperty.call(views, id) &&
    (!param || id === "portefolje");
  if (!found) {
    id = "404";
    param = "";
  }
  // position = menu order, plus 1 for each level below it, so list -> detail swipes forward and back again swipes back
  var pos =
    D.nav
      .map(function (x) {
        return x.id;
      })
      .indexOf(id) *
      10 +
    (param ? param.split("/").length : 0);
  var dir = prevIdx >= 0 && pos !== prevIdx ? (pos > prevIdx ? 1 : -1) : 0;
  prevIdx = pos;
  var key = id + "/" + param;
  if (key !== lastKey) {
    // (moving between a project and its cards doesn't change where the project's "back" goes)
    if (!param || param.split("/")[0] !== lastKey.split("/")[1])
      setFromHome(lastId === "hjem");
    lastId = id;
    lastKey = key;
  } // (a live-preview refresh keeps the same page)
  $("app").innerHTML = found ? views[id](param) : notFoundView();
  guardHero();
  cardPhotos();
  galleryLayout();
  startSlides();
  startQuotes();
  if (!skipFx) reveal(); // must run before swipe(): swipe forces a layout pass, so the hidden start state has to be in place first
  if (dir) swipe(dir);
  document.querySelectorAll("#links a").forEach(function (a) {
    a.classList.toggle("on", a.getAttribute("data-v") === id);
  });
  var n = D.nav.filter(function (x) {
    return x.id === id;
  })[0];
  var pre = !found
    ? D.seo.notFoundTitle + " – "
    : n && id !== "hjem"
      ? n.label + " – "
      : "";
  if (id === "portefolje" && param) {
    var k = slugs(D.portfolio.items).indexOf(param),
      c = findCard(D.portfolio.items, param);
    if (c) pre = (c.card.title || c.project.title) + " – ";
    else if (k >= 0) pre = D.portfolio.items[k].title + " – ";
  }
  document.title =
    id === "hjem"
      ? D.brand.name + (D.brand.tagline ? " – " + D.brand.tagline : "")
      : pre + D.brand.name; // (the server sends the same titles)
  if (id === "kontakt") bindForm();
  window.scrollTo(0, 0);
}

// Call once at start-up: back/forward buttons, internal links, old #addresses, then the first page.
export function initRouter() {
  window.addEventListener("popstate", function () {
    route();
  });
  // Turning a phone sideways (or resizing past the phone width) swaps the banner files, if they differ.
  if (phoneQuery.addEventListener)
    phoneQuery.addEventListener("change", function () {
      if (lastId === "hjem" && heroDiffers(D.hero)) route(true);
    });
  // Links inside the site change the address without reloading the page.
  document.addEventListener("click", function (e) {
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    )
      return;
    var a = e.target.closest && e.target.closest("a");
    if (!a || a.target || a.hasAttribute("download")) return;
    var h = a.getAttribute("href");
    if (!h || h.charAt(0) !== "/" || h.charAt(1) === "/") return;
    var u = new URL(a.href),
      first = u.pathname.split("/").filter(Boolean)[0] || "hjem";
    if (u.origin !== location.origin || !views[first]) return; // other addresses (e.g. /admin) load normally
    e.preventDefault();
    if (u.pathname === location.pathname) {
      window.scrollTo(0, 0);
      return;
    }
    history.pushState(null, "", u.pathname);
    route();
  });
  // Old addresses such as /#portefolje/foto become /portefolje/foto.
  var old = /^#\/?([^\/]+)(\/.*)?$/.exec(location.hash);
  if (
    old &&
    (location.pathname === "/" || /\/index\.html$/.test(location.pathname))
  ) {
    try {
      history.replaceState(
        null,
        "",
        views[old[1]] && old[1] !== "hjem"
          ? "/" + old[1] + (old[2] || "")
          : "/",
      );
    } catch (e) {}
  }
  route();
}
