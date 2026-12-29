// Small helpers used all over the editor.

export var byId = function (id) {
  return document.getElementById(id);
};
export var clone = function (object) {
  return JSON.parse(JSON.stringify(object));
};
export function createElement(tag, class_name, text) {
  var element = document.createElement(tag);
  if (class_name) element.className = class_name;
  if (text != null) element.textContent = text;
  return element;
}
export function createButton(label, class_name, onClick) {
  var button = createElement("button", class_name, label);
  button.type = "button";
  button.onclick = onClick;
  return button;
}
export function labelFromName(name) {
  return (
    name.charAt(0).toUpperCase() +
    name
      .slice(1)
      .replace(/([A-Z])/g, " $1")
      .toLowerCase()
  );
}

export function fillMissing(target, defaults) {
  // add fields that are new in data.js but not yet in the saved content
  Object.keys(defaults).forEach(function (key) {
    if (target[key] === undefined) target[key] = clone(defaults[key]);
    else if (
      target[key] &&
      defaults[key] &&
      typeof target[key] === "object" &&
      typeof defaults[key] === "object" &&
      !Array.isArray(target[key]) &&
      !Array.isArray(defaults[key])
    )
      fillMissing(target[key], defaults[key]);
  });
  return target;
}

// Is this address a video (an uploaded MP4/WebM, or an embedded one)?
export function isVideo(url) {
  return /\.(mp4|webm)(\?|#|$)|^data:video\//i.test(String(url || ""));
}
