// Which part of the site is being edited, shown one screen at a time: the start page, a section,
// or one entry (a project, a card ...). The address keeps the place, e.g. #portfolio/3/0 = the first
// card of the fourth project, so the browser's back button and reloading work as expected.
import { $, el, btn, cap } from "./util.js";
import {
  SECTIONS,
  ABOUT,
  NAV,
  VIEW,
  TABS,
  FOLD,
  HIDE,
  CARDS_ONLY,
} from "./schema.js";
import { data } from "./state.js";
import { sendPreview } from "./preview.js";
import { field, keysOf, startFields, keepFresh, entryName } from "./form.js";
import { slugs, cardsOf } from "../site/slugs.js";

var tabAt = {}; // the open tab of each screen visited, by address

function sectionName(k) {
  return SECTIONS[k] || cap(k);
}
function external(it) {
  return /^https?:\/\//i.test(String(it.externalUrl || "").trim());
}
// The screens from the section down to the entry being edited (empty = the start page).
export function place() {
  var parts = location.hash.slice(1).split("/"),
    k = parts[0];
  if (!data || !k || !Object.prototype.hasOwnProperty.call(data, k)) return [];
  var levels = [{ path: k, obj: data[k], hash: k }];
  for (var n = 1; n < parts.length; n++) {
    var up = levels[levels.length - 1],
      key = up.path === "portfolio.items" ? "gallery" : "items",
      path = up.path + "." + key,
      i = +parts[n];
    if (!FOLD[path] || !up.obj[key] || !up.obj[key][i]) break; // e.g. deleted since
    levels.push({
      path: path,
      obj: up.obj[key][i],
      parent: up.obj,
      i: i,
      hash: up.hash + "/" + i,
    });
  }
  return levels;
}
function nameOf(level) {
  return level.parent
    ? entryName(level.path, level.obj, level.i, level.parent)
    : sectionName(level.path);
}
export function go(hash) {
  if (location.hash.slice(1) === hash) show();
  else location.hash = hash; // (draws the screen, see "hashchange" below)
}
// Open entry number i of the list being shown.
export function openEntry(i) {
  var levels = place();
  go(levels[levels.length - 1].hash + "/" + i);
}
function show() {
  rebuild();
  window.scrollTo(0, 0);
  sendPreview();
}
window.addEventListener("hashchange", function () {
  if (data) show();
});

// ---- tabs ----
function tabsOf(level) {
  var entry = level.path === "portfolio.items.gallery",
    mosaic = entry && level.parent.galleryStyle !== "cards",
    many = entry && level.parent.cardPages === "photos"; // several photos on each card's page
  // Fields that do nothing with the project's current settings
  var unused = function (k) {
    if (mosaic) return CARDS_ONLY[k];
    if (entry) return many ? k === "pageImage" : k === "photos" || k === "ownPhoto";
    return k === "cardPages" && level.obj.galleryStyle !== "cards";
  };
  var keys = Array.isArray(level.obj)
    ? []
    : keysOf(level.path, level.obj).filter(function (k) {
        return !HIDE[level.path + "." + k] && !unused(k);
      });
  var used = {};
  var tabs = ((!mosaic && TABS[level.path]) || [])
    .map(function (t) {
      var ks = t.fields.filter(function (k) {
        return keys.indexOf(k) >= 0;
      });
      ks.forEach(function (k) {
        used[k] = 1;
      });
      return {
        name:
          t.cardsName && level.obj.galleryStyle === "cards"
            ? t.cardsName
            : t.name,
        note: t.note,
        view: t.view,
        fields: ks,
      };
    })
    .filter(function (t) {
      return t.fields.length;
    });
  // Fields no tab mentions still get a place.
  var rest = keys.filter(function (k) {
    return !used[k];
  });
  if (rest.length || !tabs.length)
    tabs.push({ name: tabs.length ? "Other" : "", fields: rest });
  return tabs;
}
function openTab(level, tabs) {
  return Math.min(tabAt[level.hash] || 0, tabs.length - 1);
}

// The page of the site that belongs to the screen being shown ("" = no particular page).
export function previewPath() {
  var levels = place(),
    last = levels[levels.length - 1];
  if (!last) return "/";
  var view = VIEW[levels[0].path];
  if (!view) return "";
  if (levels.length === 1 || levels[0].path !== "portfolio")
    return view === "hjem" ? "/" : "/" + view;
  var its = data.portfolio.items,
    project = levels[1].obj,
    tabs = tabsOf(last),
    tab = tabs[openTab(last, tabs)],
    url = "/portefolje/" + slugs(its)[levels[1].i];
  if (external(project) || (levels.length === 2 && tab.view === "list"))
    return "/portefolje"; // (a project on another website has no page of its own)
  if (levels.length === 2 || tab.view === "list") return url;
  var cards = cardsOf(project),
    n = cards.indexOf(last.obj);
  return n < 0 ? url : url + "/" + slugs(cards)[n];
}

// ---- drawing ----
function sideMenu(levels) {
  var box = $("sections");
  box.innerHTML = "";
  var here = levels.length ? levels[0].path : "";
  var item = function (label, hash, on, cls) {
    var b = btn(label, "n" + (cls || "") + (on ? " on" : ""), function () {
      go(hash);
    });
    if (on) b.setAttribute("aria-current", "page");
    box.appendChild(b);
    return b;
  };
  item("Start", "", !here);
  groups().forEach(function (g) {
    box.appendChild(el("h3", 0, g[0]));
    g[1].forEach(function (k) {
      item(sectionName(k), k, here === k && levels.length === 1);
      if (k === "portfolio" && here === k)
        data.portfolio.items.forEach(function (it, i) {
          var b = item(
            "",
            k + "/" + i,
            levels.length > 1 && levels[1].i === i,
            " sub",
          );
          keepFresh(function () {
            b.textContent = entryName("portfolio.items", it, i);
          });
        });
    });
  });
}
// The menu's groups, plus any section of the content that the menu doesn't know about.
function groups() {
  var known = {};
  var gs = NAV.map(function (g) {
    return [
      g[0],
      g[1].filter(function (k) {
        known[k] = 1;
        return data[k] !== undefined;
      }),
    ];
  });
  var rest = Object.keys(data).filter(function (k) {
    return !known[k];
  });
  return rest.length ? gs.concat([["Other", rest]]) : gs;
}
function startPage(form) {
  form.appendChild(el("h2", 0, "What do you want to change?"));
  form.appendChild(
    el(
      "p",
      "note",
      "Choose a part of the site. Visitors don\u2019t see your changes until you save them at the top of the screen.",
    ),
  );
  groups().forEach(function (g) {
    form.appendChild(el("h3", "gh", g[0]));
    var tiles = el("div", "tiles");
    g[1].forEach(function (k) {
      var b = btn("", "tile", function () {
        go(k);
      });
      b.appendChild(el("b", 0, sectionName(k)));
      if (ABOUT[k]) b.appendChild(el("span", 0, ABOUT[k]));
      tiles.appendChild(b);
    });
    form.appendChild(tiles);
  });
}
function crumbs(levels) {
  var nav = el("nav", "crumbs");
  nav.setAttribute("aria-label", "Where you are");
  nav.appendChild(
    btn("Start", "c", function () {
      go("");
    }),
  );
  levels.forEach(function (l, n) {
    nav.appendChild(el("span", 0, "\u203a"));
    var last = n === levels.length - 1;
    var c = last
      ? el("b")
      : btn("", "c", function () {
          go(l.hash);
        });
    keepFresh(function () {
      c.textContent = nameOf(l);
    });
    nav.appendChild(c);
  });
  return nav;
}
function warning(levels, tab) {
  var last = levels[levels.length - 1];
  if (levels[0].path !== "portfolio" || levels.length < 2) return "";
  if (external(levels[1].obj) && !(levels.length === 2 && tab.view === "list"))
    return "Not in use right now: this project\u2019s card opens another website (see the tab \u201cOn the portfolio page\u201d).";
  if (levels.length === 3 && !last.obj.image)
    return levels[1].obj.galleryStyle === "cards"
      ? "This card has no picture yet. The card and its page appear on the site once it has one."
      : "This photo has no picture yet, so it is not shown on the site.";
  return "";
}
export function rebuild() {
  var form = $("form"),
    y = window.scrollY,
    levels = place(),
    last = levels[levels.length - 1];
  startFields();
  form.innerHTML = "";
  document.body.classList.toggle("start", !last);
  sideMenu(levels);
  if (!last) return startPage(form);
  form.appendChild(crumbs(levels));
  var head = el("div", "head"),
    h = el("h2");
  if (levels.length > 1) {
    var up = levels[levels.length - 2];
    var back = btn("", "g", function () {
      go(up.hash);
    });
    keepFresh(function () {
      back.textContent = "\u2190 " + nameOf(up);
    });
    head.appendChild(back);
  }
  keepFresh(function () {
    h.textContent = nameOf(last);
  });
  head.appendChild(h);
  form.appendChild(head);
  if (levels.length === 1 && ABOUT[last.path])
    form.appendChild(el("p", "note", ABOUT[last.path]));

  var panel = el("div", "panel");
  if (Array.isArray(last.obj)) {
    panel.appendChild(field(data, last.path, last.path));
  } else {
    var tabs = tabsOf(last),
      at = openTab(last, tabs),
      tab = tabs[at];
    if (tabs.length > 1) {
      var bar = el("div", "tabs");
      tabs.forEach(function (t, n) {
        var b = btn(t.name, "t" + (n === at ? " on" : ""), function () {
          tabAt[last.hash] = n;
          rebuild();
          sendPreview();
        });
        b.setAttribute("aria-pressed", n === at);
        bar.appendChild(b);
      });
      form.appendChild(bar);
    }
    if (tab.note) panel.appendChild(el("p", "note", tab.note));
    var warn = warning(levels, tab);
    if (warn) panel.appendChild(el("p", "warn", warn));
    tab.fields.forEach(function (k) {
      panel.appendChild(field(last.obj, k, last.path + "." + k, 0, last.parent));
    });
  }
  form.appendChild(panel);
  window.scrollTo(0, y);
}
