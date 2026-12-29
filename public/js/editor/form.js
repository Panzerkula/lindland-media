// Builds the editing fields and lists from the content. (screens.js decides which of them are on screen.)
import {
  byId,
  clone,
  createElement,
  createButton,
  labelFromName,
  fillMissing,
  isVideo,
} from "./util.js";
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
import { is_online, edited_content } from "./state.js";
import { changed } from "./preview.js";
import { pickAndUpload, pickSeveral, openLibrary } from "./media.js";
import { rebuild, openEntry, currentLevels } from "./screens.js";

export function normalize(content) {
  delete content.blog; // the blog page was removed
  if (content.nav)
    content.nav = content.nav.filter(function (page) {
      return page.id !== "blogg";
    });
  fillMissing(content, DEFAULTS);
  // A draft from before there could be several quotes: make its one quote the first in the list.
  if (content.quote && !content.quote.items)
    content.quote = {
      items: content.quote.text
        ? [{ text: content.quote.text, author: content.quote.author || "" }]
        : [],
    };
  fillMissing(content, window.SITE_DATA); // anything new in data.js (e.g. in a draft saved before it existed)
  ((content.hero && content.hero.images) || []).forEach(function (slide) {
    fillMissing(slide, TEMPLATES["hero.images"]);
  });
  ((content.services && content.services.items) || []).forEach(
    function (service) {
      fillMissing(service, SERVICE_DEFAULTS);
    },
  );
  ((content.portfolio && content.portfolio.items) || []).forEach(
    function (project) {
      fillMissing(project, ITEM_DEFAULTS);
      (project.gallery || []).forEach(function (photo) {
        fillMissing(photo, TEMPLATES["portfolio.items.gallery"]);
      });
    },
  );
  return content;
}
export function keysOf(path, object) {
  var keys = Object.keys(object),
    order = ORDER[path];
  if (!order) return keys;
  return keys.sort(function (first, second) {
    var first_index = order.indexOf(first),
      second_index = order.indexOf(second);
    return (
      (first_index < 0 ? 99 : first_index) -
      (second_index < 0 ? 99 : second_index)
    );
  });
}
export function newEntry(path, sample) {
  if (TEMPLATES[path] !== undefined) return clone(TEMPLATES[path]);
  if (sample && typeof sample === "object") {
    var blank = {};
    Object.keys(sample).forEach(function (key) {
      blank[key] = "";
    });
    return blank;
  }
  return "";
}
// Texts that repeat a title typed elsewhere on the screen (headings, the path at the top, the menu).
var live_texts = [];
export function keepFresh(update) {
  live_texts.push(update);
  update();
}
function refresh() {
  live_texts.forEach(function (update) {
    update();
  });
}
// Call before drawing a new screen.
export function startFields() {
  live_texts = [];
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
export function entryName(path, item, index, parent) {
  return titleOf(item) || kindOf(path, parent) + " " + (index + 1);
}
// The entry around the fields being built, inside a list that is shown in place (e.g. "Photo 2").
var trail = [];
// ---- form builder ----
// owner = what the entry being edited belongs to (e.g. the project of a card)
export function buildField(parent, key, path, label, owner) {
  if (HIDE[path]) return document.createDocumentFragment();
  var value = parent[key];
  if (Array.isArray(value)) return buildList(parent, key, path, label);
  if (value && typeof value === "object") {
    var fieldset = createElement("fieldset");
    fieldset.appendChild(
      createElement("legend", 0, label || LABELS[key] || labelFromName(key)),
    );
    Object.keys(value).forEach(function (child_key) {
      fieldset.appendChild(
        buildField(value, child_key, path + "." + child_key),
      );
    });
    return fieldset;
  }
  var name = typeof key === "number" ? "" : key;
  var style = owner && owner.galleryStyle === "cards" ? "@cards" : ""; // names and hints can differ for cards
  label = PATH_LABELS[path + style] || PATH_LABELS[path] || label;
  var wrapper = createElement("div", "f");
  wrapper.appendChild(
    createElement(
      "label",
      0,
      label || LABELS[name] || labelFromName(String(name)),
    ),
  );
  if (
    name === "image" ||
    name === "mobileImage" ||
    name === "pageImage" ||
    name === "stillImage" ||
    name === "stillMobileImage" ||
    /^(logo|favicon|image)(Light|Dark)$/.test(name)
  ) {
    var label_text = wrapper.firstChild.textContent,
      names = currentLevels()
        .slice(1)
        .map(function (level) {
          return entryName(level.path, level.entry, level.index, level.parent);
        })
        .concat(trail);
    // What this picture belongs to, for the media library: "Webutvikling › Nettbutikk › Light mode version".
    var target = function () {
      return names.concat(label_text).join(" \u203a ");
    };
    wrapper.classList.add("pic");
    var picture_box = createElement("div", "img");
    // The small picture gets the background it will have on the site.
    if (/Light$/.test(name)) picture_box.classList.add("on-light");
    if (/Dark$/.test(name)) picture_box.classList.add("on-dark");
    if (!value)
      picture_box.appendChild(
        createElement(
          "span",
          "none",
          /^image(Light|Dark)$|^mobileImage$|^stillMobileImage$/.test(name)
            ? "Same as main image"
            : name === "pageImage"
              ? "Same as on the card"
              : "No image",
        ),
      );
    if (value) {
      var picture = createElement(isVideo(value) ? "video" : "img");
      if (isVideo(value)) {
        picture.muted = true;
        picture.preload = "metadata";
        picture.setAttribute("playsinline", "");
        picture.src = value + "#t=0.1";
      } else picture.src = value;
      picture_box.appendChild(picture);
    }
    var allow_video = VIDEO.paths.indexOf(path) >= 0;
    var setAddress = function (address) {
      parent[key] = address;
      rebuild();
      changed();
    };
    picture_box.appendChild(
      createButton("Upload", "g s", function () {
        pickAndUpload(setAddress, allow_video);
      }),
    );
    if (is_online)
      picture_box.appendChild(
        createButton("Library", "g s", function () {
          openLibrary(setAddress, allow_video, target());
        }),
      );
    if (value)
      picture_box.appendChild(
        createButton("Remove", "d s", function () {
          setAddress("");
        }),
      );
    picture_box.querySelectorAll("button").forEach(function (button) {
      button.title = button.textContent + ": " + target();
    });
    wrapper.appendChild(picture_box);
    if (value && value.indexOf("data:") === 0)
      picture_box.appendChild(
        createElement(
          "span",
          "hint",
          isVideo(value) ? "Embedded video" : "Embedded photo",
        ),
      );
    else {
      // Rarely needed, so folded away: the file's address, for a picture that lies somewhere else.
      var details = createElement("details", "addr"),
        address_input = createElement("input");
      details.appendChild(
        createElement("summary", 0, "Use a web address instead"),
      );
      address_input.type = "text";
      address_input.value = value || "";
      address_input.placeholder = "/media/\u2026 or img/photo.jpg";
      address_input.setAttribute("aria-label", label_text + ": address");
      address_input.oninput = function () {
        parent[key] = address_input.value;
        changed();
      };
      address_input.onchange = rebuild;
      details.appendChild(address_input);
      wrapper.appendChild(details);
    }
  } else if (CHOICES[name]) {
    var select = createElement("select");
    Object.keys(CHOICES[name]).forEach(function (choice) {
      var option = createElement("option", 0, CHOICES[name][choice]);
      option.value = choice;
      if (choice === value) option.selected = true;
      select.appendChild(option);
    });
    select.onchange = function () {
      parent[key] = select.value;
      if (name === "galleryStyle" || name === "cardPages") rebuild(); // other fields
      changed();
    };
    wrapper.appendChild(select);
  } else {
    var is_long =
      LONG[name] || typeof key === "number" || (value && value.length > 70);
    var input = is_long ? createElement("textarea") : createElement("input");
    if (!is_long) input.type = "text";
    input.value = value == null ? "" : value;
    if (name === "id") input.readOnly = true;
    if (path === "portfolio.items.gallery.visitLabel")
      input.placeholder =
        edited_content.portfolio.visitLabel || "Bes\u00f8k nettsiden"; // what an empty field gives
    input.oninput = function () {
      parent[key] = input.value;
      refresh();
      changed();
    };
    wrapper.appendChild(input);
  }
  var hint = HINTS[path + style] || (path in HINTS ? HINTS[path] : HINTS[name]); // a hint for this exact spot wins over one for the field name
  if (hint) wrapper.appendChild(createElement("div", "hint", hint));
  return wrapper;
}

export function buildList(parent, key, path, label) {
  var entries = parent[key],
    fieldset = createElement("fieldset"),
    is_fixed = FIXED[path],
    opens_own_screen = FOLD[path], // entries that open on a screen of their own
    kind = kindOf(path, parent);
  fieldset.appendChild(
    createElement(
      "legend",
      0,
      kind === "Card"
        ? "Cards on the project page"
        : PATH_LABELS[path] || label || LABELS[key] || labelFromName(key),
    ),
  );
  if (HINTS[path])
    fieldset.appendChild(createElement("div", "hint", HINTS[path]));
  if (!entries.length)
    fieldset.appendChild(createElement("div", "hint", "Nothing here yet."));
  var move = function (from, target) {
    if (target < 0 || target >= entries.length) return;
    entries.splice(target, 0, entries.splice(from, 1)[0]);
    rebuild();
    changed();
  };
  entries.forEach(function (item, index) {
    var name = entryName(path, item, index, parent),
      box = createElement("div", "item" + (opens_own_screen ? " row" : "")),
      header = opens_own_screen ? box : createElement("div", "h");
    if (opens_own_screen) {
      var open_button = createButton("", "open", function () {
        openEntry(index);
      });
      if (item.image !== undefined || item.gallery) {
        var thumbnail = createElement(
          item.image && !isVideo(item.image) ? "img" : "span",
          "mini",
        );
        if (item.image && !isVideo(item.image)) {
          thumbnail.src = item.image;
          thumbnail.alt = "";
        }
        open_button.appendChild(thumbnail);
      }
      var words = createElement("span", "words");
      words.appendChild(createElement("b", 0, name));
      var subtitle = item.gallery
        ? item.gallery.length +
          (item.galleryStyle === "cards" ? " card" : " photo") +
          (item.gallery.length === 1 ? "" : "s")
        : (item.title && (item.caption || item.text)) ||
          (item.author && item.text) ||
          "";
      if (subtitle) words.appendChild(createElement("span", "hint", subtitle));
      open_button.appendChild(words);
      open_button.appendChild(createElement("span", "edit", "Edit"));
      header.appendChild(open_button);
    } else {
      var heading = createElement("b");
      keepFresh(function () {
        heading.textContent = entryName(path, item, index, parent);
      });
      header.appendChild(heading);
      box.appendChild(header);
    }
    if (!is_fixed) {
      var addTool = function (symbol, class_name, description, onClick) {
        var button = createButton(symbol, class_name + " s", onClick);
        button.title = description;
        button.setAttribute("aria-label", description + ": " + name);
        header.appendChild(button);
        return button;
      };
      addTool("\u2191", "g", "Move up", function () {
        move(index, index - 1);
      }).disabled = index === 0;
      addTool("\u2193", "g", "Move down", function () {
        move(index, index + 1);
      }).disabled = index === entries.length - 1;
      addTool("Delete", "d", "Delete", function () {
        if (
          !confirm(
            "Delete \u201c" + entryName(path, item, index, parent) + "\u201d?",
          )
        )
          return;
        entries.splice(index, 1);
        rebuild();
        changed();
      });
    }
    if (!opens_own_screen) {
      trail.push(name);
      if (item && typeof item === "object")
        keysOf(path, item).forEach(function (item_key) {
          box.appendChild(buildField(item, item_key, path + "." + item_key));
        });
      else
        box.appendChild(buildField(entries, index, path + "." + index, "Text"));
      trail.pop();
    }
    fieldset.appendChild(box);
  });
  if (!is_fixed)
    fieldset.appendChild(
      createButton(
        "+ Add " + (kind === "Item" ? "another" : kind.toLowerCase()),
        "g",
        function () {
          entries.push(newEntry(path, entries[0]));
          changed();
          if (opens_own_screen) openEntry(entries.length - 1);
          else rebuild();
        },
      ),
    );
  if (path === "portfolio.items.gallery.photos") {
    // Choose many files at once; each becomes an entry of its own.
    var upload_button = createButton("Upload several photos", "", function () {
      pickSeveral(function (url) {
        var entry = newEntry(path);
        entry.image = url;
        entries.push(entry);
        rebuild();
        changed();
      });
    });
    fieldset.insertBefore(upload_button, fieldset.lastChild);
    fieldset.insertBefore(document.createTextNode(" "), fieldset.lastChild);
  }
  return fieldset;
}
