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
  PATH_LABELS,
  FOLD,
  GROUPS,
  CARDS_ONLY,
  VIDEO,
} from "./schema.js";
import { ONLINE, data } from "./state.js";
import { changed } from "./preview.js";
import { pickAndUpload, openLibrary } from "./media.js";
import { slugs, cardsOf } from "../site/slugs.js";

export function normalize(d) {
  delete d.blog; // the blog page was removed
  if (d.nav)
    d.nav = d.nav.filter(function (n) {
      return n.id !== "blogg";
    });
  fillMissing(d, DEFAULTS);
  // A draft from before there could be several quotes: make its one quote the first in the list.
  if (d.quote && !d.quote.items)
    d.quote = {
      items: d.quote.text
        ? [{ text: d.quote.text, author: d.quote.author || "" }]
        : [],
    };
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
var open = {}; // which sections are open
var openItems = new WeakSet(); // which folded entries (projects, photos ...) are open
// Texts that repeat a title typed elsewhere in the form (entry headings, "where am I" lines).
var live = [];
function keepFresh(fn) {
  live.push(fn);
  fn();
}
function refresh() {
  live.forEach(function (fn) {
    fn();
  });
}
// The entries around the field being built, e.g. [Webutvikling, Photo 2]: functions that return the name.
var trail = [];
function whereNow(names) {
  return names
    .map(function (f) {
      return f();
    })
    .join(" \u203a ");
}
// Ask the preview to show a page of the site.
function showInPreview(path) {
  try {
    $("pv").contentWindow.postMessage(
      { type: "site-nav", path: path },
      location.origin,
    );
  } catch (e) {}
}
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
  label = PATH_LABELS[path] || label;
  var f = el("div", "f");
  f.appendChild(el("label", 0, label || LABELS[name] || cap(String(name))));
  if (
    name === "image" ||
    name === "mobileImage" ||
    name === "pageImage" ||
    name === "stillImage" ||
    name === "stillMobileImage" ||
    /^(logo|favicon|image)(Light|Dark)$/.test(name)
  ) {
    var names = trail.slice(),
      labelText = f.firstChild.textContent;
    // What this picture belongs to, e.g. "Webutvikling › Photo 2: Nettbutikk › Light mode version".
    var target = function () {
      return (names.length ? whereNow(names) + " \u203a " : "") + labelText;
    };
    f.classList.add("pic");
    if (names.length) {
      var where = el("div", "where");
      f.insertBefore(where, f.firstChild);
      keepFresh(function () {
        where.textContent = whereNow(names);
      });
    }
    var box = el("div", "img");
    // The small picture gets the background it will have on the site.
    if (/Light$/.test(name)) box.classList.add("on-light");
    if (/Dark$/.test(name)) box.classList.add("on-dark");
    if (!v)
      box.appendChild(
        el(
          "span",
          "none",
          /^image(Light|Dark)$|^mobileImage$|^stillMobileImage$/.test(name)
            ? "Same as main image"
            : name === "pageImage"
              ? "Same as on the card"
              : "No image",
        ),
      );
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
          openLibrary(set, allowVideo, target());
        }),
      );
    if (v)
      box.appendChild(
        btn("Remove", "d s", function () {
          set("");
        }),
      );
    box.querySelectorAll("button").forEach(function (b) {
      b.title = b.textContent + ": " + target();
    });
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
      if (name === "galleryStyle") rebuild(); // other fields for each photo
      changed();
    };
    f.appendChild(sel);
  } else {
    var long = LONG[name] || typeof key === "number" || (v && v.length > 70);
    var inp = long ? el("textarea") : el("input");
    if (!long) inp.type = "text";
    inp.value = v == null ? "" : v;
    if (name === "id") inp.readOnly = true;
    if (path === "portfolio.items.gallery.visitLabel")
      inp.placeholder = data.portfolio.visitLabel || "Bes\u00f8k nettsiden"; // what an empty field gives
    inp.oninput = function () {
      parent[key] = inp.value;
      refresh();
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
  wrap.appendChild(
    el("legend", 0, PATH_LABELS[path] || label || LABELS[key] || cap(key)),
  );
  if (!arr.length) wrap.appendChild(el("div", "hint", "Nothing here yet."));
  arr.forEach(function (item, i) {
    var fold = FOLD[path],
      box = el(fold ? "details" : "div", "item"),
      h = el(fold ? "summary" : "div", "h"),
      name = el("b");
    var title = function () {
      return (
        (item &&
          typeof item === "object" &&
          (item.title ||
            item.label ||
            item.caption ||
            item.author ||
            item.url)) ||
        (typeof item === "string" ? item.slice(0, 30) : "")
      );
    };
    if (fold) {
      box.classList.add("fold", "k-" + fold.toLowerCase());
      box.open = openItems.has(item);
      h.appendChild(el("span", "tag", fold + " " + (i + 1)));
      if (item.image && !isVideo(item.image)) {
        var mini = el("img", "mini");
        mini.src = item.image;
        mini.alt = "";
        h.appendChild(mini);
      }
      box.addEventListener("toggle", function () {
        var opened = box.open && !openItems.has(item); // (not when the form is just redrawn)
        if (box.open) openItems.add(item);
        else if (box.isConnected) openItems.delete(item);
        // Show the project being edited. (One that links to another site has no page of its own.)
        if (opened && path === "portfolio.items" && !item.externalUrl)
          showInPreview("/portefolje/" + slugs(arr)[arr.indexOf(item)]);
        // The same for a card with a page of its own.
        if (opened && path === "portfolio.items.gallery") {
          var cards = cardsOf(parent),
            its = data.portfolio.items;
          if (cards.indexOf(item) >= 0 && !parent.externalUrl)
            showInPreview(
              "/portefolje/" +
                slugs(its)[its.indexOf(parent)] +
                "/" +
                slugs(cards)[cards.indexOf(item)],
            );
        }
      });
    }
    keepFresh(function () {
      name.textContent = fold
        ? title() || "(no title)"
        : i +
          1 +
          ". " +
          (title() || (ITEM_NAME[path] || "Item") + " " + (i + 1));
    });
    h.appendChild(name);
    if (item && Array.isArray(item.gallery))
      h.appendChild(
        el(
          "span",
          "hint",
          item.gallery.length +
            (item.gallery.length === 1 ? " photo" : " photos"),
        ),
      );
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
          if (
            confirm(
              "Delete " +
                (title() ? "\u201c" + title() + "\u201d" : "this item") +
                "?",
            )
          ) {
            arr.splice(i, 1);
            rebuild();
            changed();
          }
        }),
      );
    }
    box.appendChild(h);
    if (item && typeof item === "object") {
      trail.push(function () {
        var kind = (fold || ITEM_NAME[path] || "Item") + " " + (i + 1);
        return title() ? kind + ": " + title() : kind;
      });
      var keys = keysOf(path, item).filter(function (k) {
        return !(
          path === "portfolio.items.gallery" &&
          parent.galleryStyle !== "cards" &&
          CARDS_ONLY[k]
        );
      });
      var add = function (k) {
        keys.splice(keys.indexOf(k), 1);
        box.appendChild(field(item, k, path + "." + k));
      };
      var mosaic =
        path === "portfolio.items.gallery" && parent.galleryStyle !== "cards";
      ((!mosaic && GROUPS[path]) || []).forEach(function (g) {
        box.appendChild(el("h4", "group", g[0]));
        g[1].forEach(function (k) {
          if (keys.indexOf(k) >= 0) add(k);
        });
      });
      keys.slice().forEach(add);
      trail.pop();
    } else box.appendChild(field(arr, i, path + "." + i, "Text"));
    wrap.appendChild(box);
  });
  if (!fixed)
    wrap.appendChild(
      btn(
        ("+ Add " + (FOLD[path] || "").toLowerCase()).trim(),
        "g",
        function () {
          var added = tmpl(path, arr[0]);
          arr.push(added);
          if (FOLD[path]) openItems.add(added); // start with the new entry open
          rebuild();
          changed();
        },
      ),
    );
  return wrap;
}

export function rebuild() {
  var form = $("form"),
    y = window.scrollY;
  form.innerHTML = "";
  live = [];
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
      if (opened && VIEW[k])
        showInPreview(VIEW[k] === "hjem" ? "/" : "/" + VIEW[k]);
    });
    form.appendChild(d);
  });
  window.scrollTo(0, y);
}
