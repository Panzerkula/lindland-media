// Small helpers shared by everything: element lookup, HTML escaping, addresses.
export var byId = function (id) {
  return document.getElementById(id);
};
export var escapeHtml = function (text) {
  var holder = document.createElement("div");
  holder.textContent = text == null ? "" : text;
  return holder.innerHTML.replace(/"/g, "&quot;");
};
// Safe CSS url() for a user-supplied image path
export var cssUrl = function (url) {
  return (
    "url('" +
    String(url).replace(/['"()\\\s]/g, function (character) {
      return (
        "%" +
        ("0" + character.charCodeAt(0).toString(16)).slice(-2).toUpperCase()
      );
    }) +
    "')"
  );
};

// The site uses real paths (/portefolje/foto). Content may still contain old-style "#kontakt" links; both work.
export function link(href) {
  href = String(href || "");
  // Only ordinary link types; "javascript:" and the like would run code. (Browsers ignore spaces and
  // control characters inside the "javascript:" part, so they are removed before checking.)
  var scheme = /^([a-z][a-z0-9+.-]*):/i.exec(
    href.replace(/[\u0000-\u0020]/g, ""),
  );
  if (scheme && !/^(https?|mailto|tel)$/i.test(scheme[1])) return "/";
  if (href.charAt(0) !== "#") return href;
  href = href.slice(1).replace(/^\//, "");
  return href === "" || href === "hjem" ? "/" : "/" + href;
}

// Phone-width screens: the same width the stylesheet uses for its mobile layout.
export var phone_query = window.matchMedia
  ? matchMedia("(max-width: 720px)")
  : { matches: false };
export function isMobile() {
  return phone_query.matches;
}

export var reduce_motion =
  window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
