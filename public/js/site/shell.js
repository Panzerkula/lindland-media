// The frame around the pages: logo, menu, footer.
import { D } from "./state.js";
import { $, esc } from "./dom.js";
import { views } from "./views.js";

export function renderShell() {
  D.nav = D.nav.filter(function (n) {
    return views[n.id];
  }); // ignore menu entries for pages that no longer exist (e.g. old saved "Blogg")
  var b = D.brand,
    light = b.logoLight,
    dark = b.logoDark;
  if (light || dark) {
    // image logo; one image is used for both modes if only one is set
    var alt = esc(b.logoAlt || b.name);
    $("logo").innerHTML =
      light && dark
        ? '<img class="logo-light" src="' +
          esc(light) +
          '" alt="' +
          alt +
          '"><img class="logo-dark" src="' +
          esc(dark) +
          '" alt="' +
          alt +
          '">'
        : '<img src="' + esc(light || dark) + '" alt="' + alt + '">';
  } else {
    $("logo").innerHTML = esc(b.name) + "<small>" + esc(b.tagline) + "</small>";
  }
  $("links").innerHTML = D.nav
    .map(function (n) {
      return (
        '<a href="' +
        (n.id === "hjem" ? "/" : "/" + n.id) +
        '" data-v="' +
        n.id +
        '">' +
        esc(n.label) +
        "</a>"
      );
    })
    .join("");
  $("foot").textContent = D.brand.footer;
}

export function setMenu(open) {
  $("links").classList.toggle("open", open);
  $("mb").setAttribute("aria-expanded", open ? "true" : "false");
}

// The hamburger button on small screens: opens and closes the menu.
export function initMenu() {
  $("mb").onclick = function (e) {
    e.stopPropagation();
    setMenu(!$("links").classList.contains("open"));
  };
  document.addEventListener("click", function (e) {
    if (!$("links").contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") setMenu(false);
  });
}
