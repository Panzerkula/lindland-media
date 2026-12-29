// Builds the editing fields and lists from the content. (screens.js decides which of them are on screen.)
import { $, clone, el, btn, cap, fillMissing, isVideo } from "./util.js";
import {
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
  VIDEO,
} from "./schema.js";
import { ONLINE, data } from "./state.js";
import { changed } from "./preview.js";
import { pickAndUpload, pickSeveral, openLibrary } from "./media.js";
import { rebuild, openEntry, place } from "./screens.js";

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
// Texts that repeat a title typed elsewhere on the screen (headings, the path at the top, the menu).
var live = [];
export function keepFresh(fn) {
  live.push(fn);
  fn();
}
function refresh() {
  live.forEach(function (fn) {
    fn();
  });
}
// Call before drawing a new screen.
export function startFields() {
  live = [];
}
// What an entry of a list is: "Project", "Photo", "Card" ... (photos in the "Cards" style are cards)
function kindOf(path, parent) {
  if (
    path === "portfolio.items.gallery" &&
    parent &&
    parent.galleryStyle === "cards"
  )
    return "Card";
  return FOLD[path] || ITEM_NAME[path] || "Item";
}
function titleOf(item) {
  if (typeof item === "string") return item.slice(0, 30);
  return (
    (item &&
      (item.title || item.label || item.caption || item.author || item.url)) ||
    ""
  );
}
export function entryName(path, item, i, parent) {
  return titleOf(item) || kindOf(path, parent) + " " + (i + 1);
}
// The entry around the fields being built, inside a list that is shown in place (e.g. "Photo 2").
var trail = [];
// ---- form builder ----
// up = what the entry being edited belongs to (e.g. the project of a card)
export function field(parent, key, path, label, up) {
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
  var style = up && up.galleryStyle === "cards" ? "@cards" : ""; // names and hints can differ for cards
  label = PATH_LABELS[path + style] || PATH_LABELS[path] || label;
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
    var labelText = f.firstChild.textContent,
      names = place()
        .slice(1)
        .map(function (l) {
          return entryName(l.path, l.obj, l.i, l.parent);
        })
        .concat(trail);
    // What this picture belongs to, for the media library: "Webutvikling › Nettbutikk › Light mode version".
    var target = function () {
      return names.concat(labelText).join(" \u203a ");
    };
    f.classList.add("pic");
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
    if (v && v.indexOf("data:") === 0)
      box.appendChild(
        el("span", "hint", isVideo(v) ? "Embedded video" : "Embedded photo"),
      );
    else {
      // Rarely needed, so folded away: the file's address, for a picture that lies somewhere else.
      var more = el("details", "addr"),
        t = el("input");
      more.appendChild(el("summary", 0, "Use a web address instead"));
      t.type = "text";
      t.value = v || "";
      t.placeholder = "/media/\u2026 or img/photo.jpg";
      t.setAttribute("aria-label", labelText + ": address");
      t.oninput = function () {
        parent[key] = t.value;
        changed();
      };
      t.onchange = rebuild;
      more.appendChild(t);
      f.appendChild(more);
    }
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
      if (name === "galleryStyle" || name === "cardPages") rebuild(); // other fields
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
  var hint = HINTS[path + style] || (path in HINTS ? HINTS[path] : HINTS[name]); // a hint for this exact spot wins over one for the field name
  if (hint) f.appendChild(el("div", "hint", hint));
  return f;
}

export function list(parent, key, path, label) {
  var arr = parent[key],
    wrap = el("fieldset"),
    fixed = FIXED[path],
    fold = FOLD[path], // entries that open on a screen of their own
    kind = kindOf(path, parent);
  wrap.appendChild(
    el(
      "legend",
      0,
      kind === "Card"
        ? "Cards on the project page"
        : PATH_LABELS[path] || label || LABELS[key] || cap(key),
    ),
  );
  if (HINTS[path]) wrap.appendChild(el("div", "hint", HINTS[path]));
  if (!arr.length) wrap.appendChild(el("div", "hint", "Nothing here yet."));
  var move = function (i, to) {
    if (to < 0 || to >= arr.length) return;
    arr.splice(to, 0, arr.splice(i, 1)[0]);
    rebuild();
    changed();
  };
  arr.forEach(function (item, i) {
    var name = entryName(path, item, i, parent),
      box = el("div", "item" + (fold ? " row" : "")),
      h = fold ? box : el("div", "h");
    if (fold) {
      var open = btn("", "open", function () {
        openEntry(i);
      });
      if (item.image !== undefined || item.gallery) {
        var pic = el(item.image && !isVideo(item.image) ? "img" : "span", "mini");
        if (item.image && !isVideo(item.image)) {
          pic.src = item.image;
          pic.alt = "";
        }
        open.appendChild(pic);
      }
      var words = el("span", "words");
      words.appendChild(el("b", 0, name));
      var sub = item.gallery
        ? item.gallery.length +
          (item.galleryStyle === "cards" ? " card" : " photo") +
          (item.gallery.length === 1 ? "" : "s")
        : (item.title && (item.caption || item.text)) ||
          (item.author && item.text) ||
          "";
      if (sub) words.appendChild(el("span", "hint", sub));
      open.appendChild(words);
      open.appendChild(el("span", "edit", "Edit"));
      h.appendChild(open);
    } else {
      var b = el("b");
      keepFresh(function () {
        b.textContent = entryName(path, item, i, parent);
      });
      h.appendChild(b);
      box.appendChild(h);
    }
    if (!fixed) {
      var tool = function (sign, cls, what, fn) {
        var t = btn(sign, cls + " s", fn);
        t.title = what;
        t.setAttribute("aria-label", what + ": " + name);
        h.appendChild(t);
        return t;
      };
      tool("\u2191", "g", "Move up", function () {
        move(i, i - 1);
      }).disabled = i === 0;
      tool("\u2193", "g", "Move down", function () {
        move(i, i + 1);
      }).disabled = i === arr.length - 1;
      tool("Delete", "d", "Delete", function () {
        if (!confirm("Delete \u201c" + entryName(path, item, i, parent) + "\u201d?"))
          return;
        arr.splice(i, 1);
        rebuild();
        changed();
      });
    }
    if (!fold) {
      trail.push(name);
      if (item && typeof item === "object")
        keysOf(path, item).forEach(function (k) {
          box.appendChild(field(item, k, path + "." + k));
        });
      else box.appendChild(field(arr, i, path + "." + i, "Text"));
      trail.pop();
    }
    wrap.appendChild(box);
  });
  if (!fixed)
    wrap.appendChild(
      btn(
        "+ Add " + (kind === "Item" ? "another" : kind.toLowerCase()),
        "g",
        function () {
          arr.push(tmpl(path, arr[0]));
          changed();
          if (fold) openEntry(arr.length - 1);
          else rebuild();
        },
      ),
    );
  if (path === "portfolio.items.gallery.photos") {
    // Choose many files at once; each becomes an entry of its own.
    var many = btn("Upload several photos", "", function () {
      pickSeveral(function (url) {
        var entry = tmpl(path);
        entry.image = url;
        arr.push(entry);
        rebuild();
        changed();
      });
    });
    wrap.insertBefore(many, wrap.lastChild);
    wrap.insertBefore(document.createTextNode(" "), wrap.lastChild);
  }
  return wrap;
}
