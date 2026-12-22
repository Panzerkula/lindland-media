// Light/dark mode of the editor itself (the preview has its own switch, like the site).
// It follows the device until you choose; the choice is remembered in this browser.
// The small script in admin.html's <head> sets the mode before anything is drawn.
import { $ } from "./util.js";

var KEY = "site-editor-theme", // (the same name is used in admin.html)
  root = document.documentElement;

function show(theme) {
  root.setAttribute("data-theme", theme);
  $("theme").textContent = theme === "dark" ? "Light mode" : "Dark mode"; // what a click gives you
}
function saved() {
  try {
    return localStorage.getItem(KEY);
  } catch (e) {
    return null;
  }
}
show(root.getAttribute("data-theme") === "dark" ? "dark" : "light");
$("theme").onclick = function () {
  var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(KEY, next);
  } catch (e) {}
  show(next);
};
matchMedia("(prefers-color-scheme: dark)").addEventListener(
  "change",
  function (e) {
    if (!saved()) show(e.matches ? "dark" : "light");
  },
);
