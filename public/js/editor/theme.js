// Light/dark mode of the editor itself (the preview has its own switch, like the site).
// It follows the device until you choose; the choice is remembered in this browser.
// The small script in admin.html's <head> sets the mode before anything is drawn.
import { byId } from "./util.js";

var STORAGE_KEY = "site-editor-theme", // (the same name is used in admin.html)
  root = document.documentElement;

function applyTheme(theme) {
  root.setAttribute("data-theme", theme);
  byId("theme").setAttribute("aria-checked", theme === "dark");
}
function savedTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    return null;
  }
}
applyTheme(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
byId("theme").onclick = function () {
  var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch (error) {}
  applyTheme(next);
};
matchMedia("(prefers-color-scheme: dark)").addEventListener(
  "change",
  function (event) {
    if (!savedTheme()) applyTheme(event.matches ? "dark" : "light");
  },
);
