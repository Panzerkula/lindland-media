// Which part of the site is being edited, shown one screen at a time: the start page, a section,
// or one entry (a project, a card ...). The address keeps the place, e.g. #portfolio/3/0 = the first
// card of the fourth project, so the browser's back button and reloading work as expected.
import { byId, createElement, createButton, labelFromName } from "./util.js";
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
import { edited_content } from "./state.js";
import { sendPreview } from "./preview.js";
import {
  buildField,
  keysOf,
  startFields,
  keepFresh,
  entryName,
} from "./form.js";
import { slugsOf, cardsOf } from "../site/slugs.js";

var open_tabs = {}; // the open tab of each screen visited, by address

function sectionName(key) {
  return SECTIONS[key] || labelFromName(key);
}
function opensOtherSite(project) {
  return /^https?:\/\//i.test(String(project.externalUrl || "").trim());
}
// The screens from the section down to the entry being edited (empty = the start page).
export function currentLevels() {
  var parts = location.hash.slice(1).split("/"),
    section_key = parts[0];
  if (
    !edited_content ||
    !section_key ||
    !Object.prototype.hasOwnProperty.call(edited_content, section_key)
  )
    return [];
  var levels = [
    {
      path: section_key,
      entry: edited_content[section_key],
      hash: section_key,
    },
  ];
  for (var depth = 1; depth < parts.length; depth++) {
    var parent_level = levels[levels.length - 1],
      key = parent_level.path === "portfolio.items" ? "gallery" : "items",
      path = parent_level.path + "." + key,
      index = +parts[depth];
    if (
      !FOLD[path] ||
      !parent_level.entry[key] ||
      !parent_level.entry[key][index]
    )
      break; // e.g. deleted since
    levels.push({
      path: path,
      entry: parent_level.entry[key][index],
      parent: parent_level.entry,
      index: index,
      hash: parent_level.hash + "/" + index,
    });
  }
  return levels;
}
function nameOf(level) {
  return level.parent
    ? entryName(level.path, level.entry, level.index, level.parent)
    : sectionName(level.path);
}
export function goTo(hash) {
  if (location.hash.slice(1) === hash) showScreen();
  else location.hash = hash; // (draws the screen, see "hashchange" below)
}
// Open the entry with this index in the list being shown.
export function openEntry(index) {
  var levels = currentLevels();
  goTo(levels[levels.length - 1].hash + "/" + index);
}
function showScreen() {
  rebuild();
  window.scrollTo(0, 0);
  sendPreview();
}
window.addEventListener("hashchange", function () {
  if (edited_content) showScreen();
});

// ---- tabs ----
function tabsOf(level) {
  var entry = level.path === "portfolio.items.gallery",
    mosaic = entry && level.parent.galleryStyle !== "cards",
    several_photos = entry && level.parent.cardPages === "photos"; // several photos on each card's page
  // Fields that do nothing with the project's current settings
  var unused = function (key) {
    if (mosaic) return CARDS_ONLY[key];
    if (entry)
      return several_photos
        ? key === "pageImage"
        : key === "photos" || key === "ownPhoto";
    return key === "cardPages" && level.entry.galleryStyle !== "cards";
  };
  var keys = Array.isArray(level.entry)
    ? []
    : keysOf(level.path, level.entry).filter(function (key) {
        return !HIDE[level.path + "." + key] && !unused(key);
      });
  var used_keys = {};
  var tabs = ((!mosaic && TABS[level.path]) || [])
    .map(function (tab) {
      var tab_keys = tab.fields.filter(function (key) {
        return keys.indexOf(key) >= 0;
      });
      tab_keys.forEach(function (key) {
        used_keys[key] = 1;
      });
      return {
        name:
          tab.cardsName && level.entry.galleryStyle === "cards"
            ? tab.cardsName
            : tab.name,
        note: tab.note,
        view: tab.view,
        fields: tab_keys,
      };
    })
    .filter(function (tab) {
      return tab.fields.length;
    });
  // Fields no tab mentions still get a place.
  var rest_keys = keys.filter(function (key) {
    return !used_keys[key];
  });
  if (rest_keys.length || !tabs.length)
    tabs.push({ name: tabs.length ? "Other" : "", fields: rest_keys });
  return tabs;
}
function openTabIndex(level, tabs) {
  return Math.min(open_tabs[level.hash] || 0, tabs.length - 1);
}

// The page of the site that belongs to the screen being shown ("" = no particular page).
export function previewPath() {
  var levels = currentLevels(),
    current_level = levels[levels.length - 1];
  if (!current_level) return "/";
  var view = VIEW[levels[0].path];
  if (!view) return "";
  if (levels.length === 1 || levels[0].path !== "portfolio")
    return view === "hjem" ? "/" : "/" + view;
  var projects = edited_content.portfolio.items,
    project = levels[1].entry,
    tabs = tabsOf(current_level),
    tab = tabs[openTabIndex(current_level, tabs)],
    url = "/portefolje/" + slugsOf(projects)[levels[1].index];
  if (opensOtherSite(project) || (levels.length === 2 && tab.view === "list"))
    return "/portefolje"; // (a project on another website has no page of its own)
  if (levels.length === 2 || tab.view === "list") return url;
  var cards = cardsOf(project),
    index = cards.indexOf(current_level.entry);
  return index < 0 ? url : url + "/" + slugsOf(cards)[index];
}

// ---- drawing ----
function sideMenu(levels) {
  var menu = byId("sections");
  menu.innerHTML = "";
  var current_section = levels.length ? levels[0].path : "";
  var addButton = function (label, hash, is_current, class_name) {
    var button = createButton(
      label,
      "n" + (class_name || "") + (is_current ? " on" : ""),
      function () {
        goTo(hash);
      },
    );
    if (is_current) button.setAttribute("aria-current", "page");
    menu.appendChild(button);
    return button;
  };
  addButton("Start", "", !current_section);
  groups().forEach(function (group) {
    menu.appendChild(createElement("h3", 0, group[0]));
    group[1].forEach(function (key) {
      addButton(
        sectionName(key),
        key,
        current_section === key && levels.length === 1,
      );
      if (key === "portfolio" && current_section === key)
        edited_content.portfolio.items.forEach(function (project, index) {
          var button = addButton(
            "",
            key + "/" + index,
            levels.length > 1 && levels[1].index === index,
            " sub",
          );
          keepFresh(function () {
            button.textContent = entryName("portfolio.items", project, index);
          });
        });
    });
  });
}
// The menu's groups, plus any section of the content that the menu doesn't know about.
function groups() {
  var known_keys = {};
  var menu_groups = NAV.map(function (group) {
    return [
      group[0],
      group[1].filter(function (key) {
        known_keys[key] = 1;
        return edited_content[key] !== undefined;
      }),
    ];
  });
  var other_keys = Object.keys(edited_content).filter(function (key) {
    return !known_keys[key];
  });
  return other_keys.length
    ? menu_groups.concat([["Other", other_keys]])
    : menu_groups;
}
function startPage(form) {
  form.appendChild(createElement("h2", 0, "What do you want to change?"));
  form.appendChild(
    createElement(
      "p",
      "note",
      "Choose a part of the site. Visitors don\u2019t see your changes until you save them at the top of the screen.",
    ),
  );
  groups().forEach(function (group) {
    form.appendChild(createElement("h3", "gh", group[0]));
    var tiles = createElement("div", "tiles");
    group[1].forEach(function (key) {
      var tile = createButton("", "tile", function () {
        goTo(key);
      });
      tile.appendChild(createElement("b", 0, sectionName(key)));
      if (ABOUT[key]) tile.appendChild(createElement("span", 0, ABOUT[key]));
      tiles.appendChild(tile);
    });
    form.appendChild(tiles);
  });
}
function crumbs(levels) {
  var nav = createElement("nav", "crumbs");
  nav.setAttribute("aria-label", "Where you are");
  nav.appendChild(
    createButton("Start", "c", function () {
      goTo("");
    }),
  );
  levels.forEach(function (level, index) {
    nav.appendChild(createElement("span", 0, "\u203a"));
    var is_last = index === levels.length - 1;
    var crumb = is_last
      ? createElement("b")
      : createButton("", "c", function () {
          goTo(level.hash);
        });
    keepFresh(function () {
      crumb.textContent = nameOf(level);
    });
    nav.appendChild(crumb);
  });
  return nav;
}
function warning(levels, tab) {
  var current_level = levels[levels.length - 1];
  if (levels[0].path !== "portfolio" || levels.length < 2) return "";
  if (
    opensOtherSite(levels[1].entry) &&
    !(levels.length === 2 && tab.view === "list")
  )
    return "Not in use right now: this project\u2019s card opens another website (see the tab \u201cOn the portfolio page\u201d).";
  if (levels.length === 3 && !current_level.entry.image)
    return levels[1].entry.galleryStyle === "cards"
      ? "This card has no picture yet. The card and its page appear on the site once it has one."
      : "This photo has no picture yet, so it is not shown on the site.";
  return "";
}
export function rebuild() {
  var form = byId("form"),
    scroll_position = window.scrollY,
    levels = currentLevels(),
    current_level = levels[levels.length - 1];
  startFields();
  form.innerHTML = "";
  document.body.classList.toggle("start", !current_level);
  sideMenu(levels);
  if (!current_level) return startPage(form);
  form.appendChild(crumbs(levels));
  var header = createElement("div", "head"),
    heading = createElement("h2");
  if (levels.length > 1) {
    var parent_level = levels[levels.length - 2];
    var back_button = createButton("", "g", function () {
      goTo(parent_level.hash);
    });
    keepFresh(function () {
      back_button.textContent = "\u2190 " + nameOf(parent_level);
    });
    header.appendChild(back_button);
  }
  keepFresh(function () {
    heading.textContent = nameOf(current_level);
  });
  header.appendChild(heading);
  form.appendChild(header);
  if (levels.length === 1 && ABOUT[current_level.path])
    form.appendChild(createElement("p", "note", ABOUT[current_level.path]));

  var panel = createElement("div", "panel");
  if (Array.isArray(current_level.entry)) {
    panel.appendChild(
      buildField(edited_content, current_level.path, current_level.path),
    );
  } else {
    var tabs = tabsOf(current_level),
      open_index = openTabIndex(current_level, tabs),
      tab = tabs[open_index];
    if (tabs.length > 1) {
      var tab_bar = createElement("div", "tabs");
      tabs.forEach(function (tab_item, index) {
        var tab_button = createButton(
          tab_item.name,
          "t" + (index === open_index ? " on" : ""),
          function () {
            open_tabs[current_level.hash] = index;
            rebuild();
            sendPreview();
          },
        );
        tab_button.setAttribute("aria-pressed", index === open_index);
        tab_bar.appendChild(tab_button);
      });
      form.appendChild(tab_bar);
    }
    if (tab.note) panel.appendChild(createElement("p", "note", tab.note));
    var warning_text = warning(levels, tab);
    if (warning_text)
      panel.appendChild(createElement("p", "warn", warning_text));
    tab.fields.forEach(function (key) {
      panel.appendChild(
        buildField(
          current_level.entry,
          key,
          current_level.path + "." + key,
          0,
          current_level.parent,
        ),
      );
    });
  }
  form.appendChild(panel);
  window.scrollTo(0, scroll_position);
}
