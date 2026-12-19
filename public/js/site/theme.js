// Light/dark mode: the switch in the header. The choice lasts for the visit; the default follows the device.
import { $, reduceMotion } from "./dom.js";

var themeTimer = null;
function isDark() {
  var t = document.documentElement.getAttribute("data-theme");
  return (
    t === "dark" || (!t && matchMedia("(prefers-color-scheme:dark)").matches)
  );
}
export function syncSwitch() {
  var b = $("th");
  if (b) b.setAttribute("aria-checked", isDark() ? "true" : "false");
}
function toggleTheme() {
  var r = document.documentElement,
    dark = isDark();
  var apply = function () {
    r.setAttribute("data-theme", dark ? "light" : "dark");
    syncSwitch();
  };
  if (reduceMotion) return apply();
  // Best: the browser crossfades the whole page (also the logo swap). Fallback: fade the colours.
  if (document.startViewTransition) {
    document.startViewTransition(apply);
    return;
  }
  clearTimeout(themeTimer);
  r.classList.add("theme-fade");
  apply();
  themeTimer = setTimeout(function () {
    r.classList.remove("theme-fade");
  }, 450);
}

export function initTheme() {
  $("th").onclick = toggleTheme;
  syncSwitch();
  try {
    matchMedia("(prefers-color-scheme:dark)").addEventListener(
      "change",
      syncSwitch,
    );
  } catch (e) {}
}
