// Small helpers shared by everything: element lookup, HTML escaping, addresses.
export var $ = function (id) {
  return document.getElementById(id);
};
export var esc = function (s) {
  var d = document.createElement("div");
  d.textContent = s == null ? "" : s;
  return d.innerHTML.replace(/"/g, "&quot;");
};
// Safe CSS url() for a user-supplied image path
export var cssUrl = function (u) {
  return (
    "url('" +
    String(u).replace(/['"()\\\s]/g, function (c) {
      return "%" + ("0" + c.charCodeAt(0).toString(16)).slice(-2).toUpperCase();
    }) +
    "')"
  );
};

// The site uses real paths (/portefolje/foto). Content may still contain old-style "#kontakt" links; both work.
export function link(h) {
  h = String(h || "");
  if (h.charAt(0) !== "#") return h;
  h = h.slice(1).replace(/^\//, "");
  return h === "" || h === "hjem" ? "/" : "/" + h;
}

// Phone-width screens: the same width the stylesheet uses for its mobile layout.
export var phoneQuery = window.matchMedia
  ? matchMedia("(max-width: 720px)")
  : { matches: false };
export function isMobile() {
  return phoneQuery.matches;
}

export var reduceMotion =
  window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
