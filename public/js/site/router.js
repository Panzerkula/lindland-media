// Which page is showing: reads the address, draws the page, and keeps links inside the site from reloading it.
import { site_content, setFromHome } from "./state.js";
import { byId, phone_query, reduce_motion } from "./dom.js";
import { slugsOf, findCard } from "./slugs.js";
import { views, notFoundView } from "./views.js";
import { heroDiffers } from "./templates.js";
import { setMenu } from "./shell.js";
import { closeViewer } from "./viewer.js";
import { bindForm } from "./contact.js";
import {
  swipe,
  liftPage,
  growPage,
  shrinkPage,
  stepBackHome,
  findOrigin,
  clearLifted,
  revealOnScroll,
  guardHero,
  cardPhotos,
  startSlides,
  startVideos,
} from "./effects.js";
import { arrangeGalleries } from "./mosaic.js";
import { startQuotes } from "./quotes.js";
import { startCards } from "./cards.js";

var previous_position = -1,
  last_page_id = "",
  last_key = "";

// clicked = the link that was clicked to get here, if any: a card, a "back" link and links to the front page have
// their own animation
export function route(skip_effects, clicked) {
  clearLifted(); // (left over if you move on before a zoom has finished)
  var is_card = !!clicked && clicked.matches(".card"),
    // the logo and "Hjem" in the menu (a "back" link to the front page goes to the card it came from instead)
    is_home =
      !!clicked &&
      !clicked.matches(".card, .back") &&
      location.pathname === "/",
    lifted =
      !reduce_motion &&
      clicked &&
      (is_card || is_home || clicked.matches(".back"))
        ? liftPage(clicked)
        : null,
    left_page = last_key;
  closeViewer();
  setMenu(false);
  var parts = location.pathname.split("/").filter(Boolean),
    page_id = parts[0] || "hjem",
    param = "";
  try {
    param = decodeURIComponent(parts.slice(1).join("/"));
  } catch (error) {}
  if (parts[parts.length - 1] === "index.html") {
    page_id = "hjem"; // the site opened as a plain file
    param = "";
  }
  // Pages without sub-pages: /kontakt/noe does not exist either.
  var found =
    Object.prototype.hasOwnProperty.call(views, page_id) &&
    (!param || page_id === "portefolje");
  if (!found) {
    page_id = "404";
    param = "";
  }
  // position = menu order, plus 1 for each level below it, so list -> detail swipes forward and back again swipes back
  var position =
    site_content.nav
      .map(function (page) {
        return page.id;
      })
      .indexOf(page_id) *
      10 +
    (param ? param.split("/").length : 0);
  var direction =
    previous_position >= 0 && position !== previous_position
      ? position > previous_position
        ? 1
        : -1
      : 0;
  previous_position = position;
  var key = page_id + "/" + param;
  if (key !== last_key) {
    // (moving between a project and its cards doesn't change where the project's "back" goes)
    if (!param || param.split("/")[0] !== last_key.split("/")[1])
      setFromHome(last_page_id === "hjem");
    last_page_id = page_id;
    last_key = key;
  } // (a live-preview refresh keeps the same page)
  byId("app").innerHTML = found ? views[page_id](param) : notFoundView();
  guardHero();
  cardPhotos();
  var galleries_ready = arrangeGalleries();
  startSlides();
  startQuotes();
  startCards();
  // (going home always leads to the top; a "back" link may start further down the page, at the card)
  var origin_card =
    lifted && !is_card && !is_home ? findOrigin(left_page) : null;
  var zoom = lifted ? { is_opening: is_card, origin_card: origin_card } : null;
  // must run before swipe(): swipe forces a layout pass, so the hidden start state has to be in place first
  if (!skip_effects) revealOnScroll(galleries_ready, zoom);
  if (lifted && is_card) growPage(lifted);
  else if (lifted && is_home) stepBackHome(lifted);
  else if (lifted) shrinkPage(lifted, origin_card);
  else if (direction) swipe(direction);
  if (!lifted) startVideos(); // (otherwise when the zoom has finished)
  document.querySelectorAll("#links a").forEach(function (anchor) {
    anchor.classList.toggle("on", anchor.getAttribute("data-v") === page_id);
  });
  var menu_entry = site_content.nav.filter(function (page) {
    return page.id === page_id;
  })[0];
  var title_start = !found
    ? site_content.seo.notFoundTitle + " - "
    : menu_entry && page_id !== "hjem"
      ? menu_entry.label + " - "
      : "";
  if (page_id === "portefolje" && param) {
    var index = slugsOf(site_content.portfolio.items).indexOf(param),
      found_card = findCard(site_content.portfolio.items, param);
    if (found_card)
      title_start = (found_card.card.title || found_card.project.title) + " - ";
    else if (index >= 0)
      title_start = site_content.portfolio.items[index].title + " - ";
  }
  document.title =
    page_id === "hjem"
      ? site_content.brand.name +
        (site_content.brand.tagline ? " - " + site_content.brand.tagline : "")
      : title_start + site_content.brand.name; // (the server sends the same titles)
  if (page_id === "kontakt") bindForm();
  if (!lifted) window.scrollTo(0, 0); // (otherwise revealOnScroll has done it)
}

// Call once at start-up: back/forward buttons, internal links, old #addresses, then the first page.
export function initRouter() {
  window.addEventListener("popstate", function () {
    route();
  });
  // Turning a phone sideways (or resizing past the phone width) swaps the banner files, if they differ.
  if (phone_query.addEventListener)
    phone_query.addEventListener("change", function () {
      if (last_page_id === "hjem" && heroDiffers(site_content.hero))
        route(true);
    });
  // Links inside the site change the address without reloading the page.
  document.addEventListener("click", function (event) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    var anchor = event.target.closest && event.target.closest("a");
    if (!anchor || anchor.target || anchor.hasAttribute("download")) return;
    var href = anchor.getAttribute("href");
    if (!href || href.charAt(0) !== "/" || href.charAt(1) === "/") return;
    var url = new URL(anchor.href),
      first_part = url.pathname.split("/").filter(Boolean)[0] || "hjem";
    if (url.origin !== location.origin || !views[first_part]) return; // other addresses (e.g. /admin) load normally
    event.preventDefault();
    if (url.pathname === location.pathname) {
      window.scrollTo(0, 0);
      return;
    }
    history.pushState(null, "", url.pathname);
    route(false, anchor);
  });
  // Old addresses such as /#portefolje/foto become /portefolje/foto.
  var old_address = /^#\/?([^\/]+)(\/.*)?$/.exec(location.hash);
  if (
    old_address &&
    (location.pathname === "/" || /\/index\.html$/.test(location.pathname))
  ) {
    try {
      history.replaceState(
        null,
        "",
        views[old_address[1]] && old_address[1] !== "hjem"
          ? "/" + old_address[1] + (old_address[2] || "")
          : "/",
      );
    } catch (error) {}
  }
  route();
}
