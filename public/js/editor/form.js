// Builds the editing form from the content, section by section.
import { $, clone, el, btn, cap, fillMissing, isVideo } from "./util.js";
import {
  SECTIONS,
  VIEW,
  LABELS,
  HINTS,
  ITEM_NAME,
  CHOICES,
  TEMPLATES,
  DEFAULTS,
  ITEM_DEFAULTS,
  SERVICE_DEFAULTS,
  HIDE,
  ORDER,
  FIXED,
  LONG,
  VIDEO,
} from "./schema.js";
import { ONLINE, data } from "./state.js";
import { changed } from "./preview.js";
import { pickAndUpload, openLibrary } from "./media.js";

export function normalize(d) {
  delete d.blog; // the blog page was removed
  if (d.nav)
    d.nav = d.nav.filter(function (n) {
      return n.id !== "blogg";
    });
  fillMissing(d, DEFAULTS);
  fillMissing(d, window.SITE_DATA); // anything new in data.js (e.g. in a draft saved before it existed)
  ((d.hero && d.hero.images) || []).forEach(function (it) {
    fillMissing(it, TEMPLATES["hero.images"]);
  });
  ((d.services && d.services.items) || []).forEach(function (it) {
    fillMissing(it, SERVICE_DEFAULTS);
  });
  ((d.portfolio && d.portfolio.items) || []).forEach(function (it) {
    fillMissing(it, ITEM_DEFAULTS);
    (it.gallery || []).forEach(function (g) {
      fillMissing(g, TEMPLATES["portfolio.items.gallery"]);
    });
  });
  return d;
}
export function keysOf(path, o) {
  var ks = Object.keys(o),
    ord = ORDER[path];
  if (!ord) return ks;
  return ks.sort(function (a, b) {
    var i = ord.indexOf(a),
      j = ord.indexOf(b);
    return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
  });
}
export function tmpl(path, sample) {
  if (TEMPLATES[path] !== undefined) return clone(TEMPLATES[path]);
  if (sample && typeof sample === "object") {
    var o = {};
    Object.keys(sample).forEach(function (k) {
      o[k] = "";
    });
    return o;
  }
  return "";
}
var open = {};
// ---- form builder ----
export function field(parent, key, path, label) {
  if (HIDE[path]) return document.createDocumentFragment();
  var v = parent[key];
  if (Array.isArray(v)) return list(parent, key, path, label);
  if (v && typeof v === "object") {
    var fs = el("fieldset");
    fs.appendChild(el("legend", 0, label || LABELS[key] || cap(key)));
    Object.keys(v).forEach(function (k) {
      fs.appendChild(field(v, k, path + "." + k));
    });
    return fs;
  }
  var name = typeof key === "number" ? "" : key;
  if (path === "hero.image") label = "Banner image 1 (front page)";
  if (path === "hero.mobileImage") label = "Banner image 1: mobile version";
  var f = el("div", "f");
  f.appendChild(el("label", 0, label || LABELS[name] || cap(String(name))));
  if (
    name === "image" ||
    name === "mobileImage" ||
    /^(logo|favicon|image)(Light|Dark)$/.test(name)
  ) {
    var box = el("div", "img");
    if (v) {
      var pic = el(isVideo(v) ? "video" : "img");
      if (isVideo(v)) {
        pic.muted = true;
        pic.preload = "metadata";
        pic.setAttribute("playsinline", "");
        pic.src = v + "#t=0.1";
      } else pic.src = v;
      box.appendChild(pic);
    }
    var allowVideo = VIDEO.paths.indexOf(path) >= 0;
    if (v && v.indexOf("data:") === 0)
      box.appendChild(
        el("span", "hint", isVideo(v) ? "Embedded video" : "Embedded photo"),
      );
    else {
      var t = el("input");
      t.type = "text";
      t.value = v || "";
      t.placeholder = "/media/… or img/photo.jpg";
      t.style.maxWidth = "220px";
      t.oninput = function () {
        parent[key] = t.value;
        changed();
      };
      t.onchange = rebuild;
      box.appendChild(t);
    }
    var set = function (u) {
      parent[key] = u;
      rebuild();
      changed();
    };
    box.appendChild(
      btn("Upload", "g s", function () {
        pickAndUpload(set, allowVideo);
      }),
    );
    if (ONLINE)
      box.appendChild(
        btn("Library", "g s", function () {
          openLibrary(set, allowVideo);
        }),
      );
    if (v)
      box.appendChild(
        btn("Remove", "d s", function () {
          set("");
        }),
      );
    f.appendChild(box);
  } else if (CHOICES[name]) {
    var sel = el("select");
    Object.keys(CHOICES[name]).forEach(function (k) {
      var o = el("option", 0, CHOICES[name][k]);
      o.value = k;
      if (k === v) o.selected = true;
      sel.appendChild(o);
    });
    sel.onchange = function () {
      parent[key] = sel.value;
      changed();
    };
    f.appendChild(sel);
  } else {
    var long = LONG[name] || typeof key === "number" || (v && v.length > 70);
    var inp = long ? el("textarea") : el("input");
    if (!long) inp.type = "text";
    inp.value = v == null ? "" : v;
    if (name === "id") inp.readOnly = true;
    inp.oninput = function () {
      parent[key] = inp.value;
      changed();
    };
    f.appendChild(inp);
  }
  var hint = HINTS[path] || HINTS[name]; // a hint for this exact spot wins over one for the field name
  if (hint) f.appendChild(el("div", "hint", hint));
  return f;
}

export function list(parent, key, path, label) {
  var arr = parent[key],
    wrap = el("fieldset"),
    fixed = FIXED[path];
  wrap.appendChild(el("legend", 0, label || LABELS[key] || cap(key)));
  if (!arr.length) wrap.appendChild(el("div", "hint", "Nothing here yet."));
  arr.forEach(function (item, i) {
    var box = el("div", "item"),
      h = el("div", "h");
    var title =
      (item &&
        typeof item === "object" &&
        (item.title || item.label || item.caption || item.url)) ||
      (typeof item === "string" ? item.slice(0, 30) : "") ||
      (ITEM_NAME[path] || "Item") + " " + (i + 1);
    h.appendChild(el("b", 0, i + 1 + ". " + title));
    if (!fixed) {
      h.appendChild(
        btn("↑", "g s", function () {
          if (i > 0) {
            arr.splice(i - 1, 0, arr.splice(i, 1)[0]);
            rebuild();
            changed();
          }
        }),
      );
      h.appendChild(
        btn("↓", "g s", function () {
          if (i < arr.length - 1) {
            arr.splice(i + 1, 0, arr.splice(i, 1)[0]);
            rebuild();
            changed();
          }
        }),
      );
      h.appendChild(
        btn("Delete", "d s", function () {
          if (confirm("Delete this item?")) {
            arr.splice(i, 1);
            rebuild();
            changed();
          }
        }),
      );
    }
    box.appendChild(h);
    if (item && typeof item === "object")
      keysOf(path, item).forEach(function (k) {
        box.appendChild(field(item, k, path + "." + k));
      });
    else box.appendChild(field(arr, i, path + "." + i, "Text"));
    wrap.appendChild(box);
  });
  if (!fixed)
    wrap.appendChild(
      btn("+ Add", "g", function () {
        arr.push(tmpl(path, arr[0]));
        rebuild();
        changed();
      }),
    );
  return wrap;
}

export function rebuild() {
  var form = $("form"),
    y = window.scrollY;
  form.innerHTML = "";
  Object.keys(data).forEach(function (k) {
    var d = el("details", "sec");
    if (open[k]) d.open = true;
    d.appendChild(el("summary", 0, SECTIONS[k] || cap(k)));
    var inner = el("div", "in");
    d.appendChild(inner);
    var v = data[k];
    if (Array.isArray(v) || typeof v !== "object")
      inner.appendChild(field(data, k, k));
    else
      keysOf(k, v).forEach(function (kk) {
        inner.appendChild(field(v, kk, k + "." + kk));
      });
    d.addEventListener("toggle", function () {
      // Redrawing the form re-opens sections that were open already; only a newly opened one moves the preview.
      var opened = d.open && !open[k];
      open[k] = d.open;
      if (opened && VIEW[k]) {
        try {
          $("pv").contentWindow.postMessage(
            {
              type: "site-nav",
              path: VIEW[k] === "hjem" ? "/" : "/" + VIEW[k],
            },
            location.origin,
          );
        } catch (e) {}
      }
    });
    form.appendChild(d);
  });
  window.scrollTo(0, y);
}
