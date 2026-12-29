// The frame around the pages: logo, menu, footer.
import { site_content } from "./state.js";
import { byId, escapeHtml } from "./dom.js";
import { views } from "./views.js";

export function renderShell() {
  site_content.nav = site_content.nav.filter(function (page) {
    return views[page.id];
  }); // ignore menu entries for pages that no longer exist (e.g. old saved "Blogg")
  var brand = site_content.brand,
    light = brand.logoLight,
    dark = brand.logoDark;
  if (light || dark) {
    // image logo; one image is used for both modes if only one is set
    var alt = escapeHtml(brand.logoAlt || brand.name);
    byId("logo").innerHTML =
      light && dark
        ? '<img class="logo-light" src="' +
          escapeHtml(light) +
          '" alt="' +
          alt +
          '"><img class="logo-dark" src="' +
          escapeHtml(dark) +
          '" alt="' +
          alt +
          '">'
        : '<img src="' + escapeHtml(light || dark) + '" alt="' + alt + '">';
  } else {
    byId("logo").innerHTML =
      escapeHtml(brand.name) +
      "<small>" +
      escapeHtml(brand.tagline) +
      "</small>";
  }
  byId("links").innerHTML = site_content.nav
    .map(function (page) {
      return (
        '<a href="' +
        (page.id === "hjem" ? "/" : "/" + page.id) +
        '" data-v="' +
        page.id +
        '">' +
        escapeHtml(page.label) +
        "</a>"
      );
    })
    .join("");
  byId("foot").textContent = site_content.brand.footer;
}

export function setMenu(open) {
  byId("links").classList.toggle("open", open);
  byId("mb").setAttribute("aria-expanded", open ? "true" : "false");
}

// The hamburger button on small screens: opens and closes the menu.
export function initMenu() {
  byId("mb").onclick = function (event) {
    event.stopPropagation();
    setMenu(!byId("links").classList.contains("open"));
  };
  document.addEventListener("click", function (event) {
    if (!byId("links").contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setMenu(false);
  });
}
