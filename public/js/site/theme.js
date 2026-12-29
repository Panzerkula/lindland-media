// Light/dark mode: the switch in the header. The choice lasts for the visit; the default follows the device.
import { byId, reduce_motion } from "./dom.js";

var theme_timer = null;
function isDark() {
  var theme = document.documentElement.getAttribute("data-theme");
  return (
    theme === "dark" ||
    (!theme && matchMedia("(prefers-color-scheme:dark)").matches)
  );
}
export function syncSwitch() {
  var button = byId("th");
  if (button) button.setAttribute("aria-checked", isDark() ? "true" : "false");
}
function toggleTheme() {
  var root = document.documentElement,
    dark = isDark();
  var applyTheme = function () {
    root.setAttribute("data-theme", dark ? "light" : "dark");
    syncSwitch();
  };
  if (reduce_motion) return applyTheme();
  // Best: the browser crossfades the whole page (also the logo swap). Fallback: fade the colours.
  if (document.startViewTransition) {
    document.startViewTransition(applyTheme);
    return;
  }
  clearTimeout(theme_timer);
  root.classList.add("theme-fade");
  applyTheme();
  theme_timer = setTimeout(function () {
    root.classList.remove("theme-fade");
  }, 450);
}

export function initTheme() {
  byId("th").onclick = toggleTheme;
  syncSwitch();
  try {
    matchMedia("(prefers-color-scheme:dark)").addEventListener(
      "change",
      syncSwitch,
    );
  } catch (error) {}
}
