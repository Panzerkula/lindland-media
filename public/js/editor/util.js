// Small helpers used all over the editor.

export var $ = function (id) {
  return document.getElementById(id);
};
export var clone = function (o) {
  return JSON.parse(JSON.stringify(o));
};
export function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
export function btn(label, cls, fn) {
  var b = el("button", cls, label);
  b.type = "button";
  b.onclick = fn;
  return b;
}
export function cap(s) {
  return (
    s.charAt(0).toUpperCase() +
    s
      .slice(1)
      .replace(/([A-Z])/g, " $1")
      .toLowerCase()
  );
}

export function fillMissing(t, d) {
  // add fields that are new in data.js but not yet in the saved content
  Object.keys(d).forEach(function (k) {
    if (t[k] === undefined) t[k] = clone(d[k]);
    else if (
      t[k] &&
      d[k] &&
      typeof t[k] === "object" &&
      typeof d[k] === "object" &&
      !Array.isArray(t[k]) &&
      !Array.isArray(d[k])
    )
      fillMissing(t[k], d[k]);
  });
  return t;
}

// Is this address a video (an uploaded MP4/WebM, or an embedded one)?
export function isVideo(u) {
  return /\.(mp4|webm)(\?|#|$)|^data:video\//i.test(String(u || ""));
}
