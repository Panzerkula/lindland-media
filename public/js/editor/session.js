// Start-up: find out if the server is there, load the content, show the form.
import { $, clone, fillMissing } from "./util.js";
import { DRAFT } from "./schema.js";
import { ONLINE, ORIGINAL, setOnline, setOriginal, setData } from "./state.js";
import { status } from "./preview.js";
import { showLogin } from "./login.js";
import { normalize, rebuild } from "./form.js";
import { setWho } from "./accounts.js";
import { msgCount } from "./inbox.js";

// ---- start ----
export function begin() {
  setData(clone(ORIGINAL));
  try {
    var saved = localStorage.getItem(DRAFT);
    if (
      saved &&
      saved !== JSON.stringify(ORIGINAL) &&
      confirm("Restore your unsaved draft from last time?")
    )
      setData(normalize(JSON.parse(saved)));
  } catch (e) {}
  $("save").textContent = ONLINE ? "Save & publish" : "Download data.js";
  $("libbtn").hidden =
    $("out").hidden =
    $("bk").hidden =
    $("msgbtn").hidden =
      !ONLINE;
  msgCount();
  $("help").innerHTML = ONLINE
    ? "<b>How it works:</b> edit the fields, upload photos where they belong, and watch the preview. Click <b>Save &amp; publish</b> to put it on the live site."
    : "<b>Offline mode:</b> edit, then click <b>Download data.js</b> and replace <code>js/data.js</code> on your site. (Run the server to get saving and uploads.)";
  rebuild();
  status();
}
export function loadOnline() {
  fetch("/api/content", { cache: "no-store" })
    .then(function (r) {
      return r.json();
    })
    .then(function (j) {
      setOriginal(normalize(fillMissing(j, window.SITE_DATA)));
      begin();
    });
}
// Find out whether the server is there; if so show the login or load the content, else work offline.
export function boot() {
  fetch("/api/me", { cache: "no-store" })
    .then(function (r) {
      return r.ok ? r.json() : Promise.reject();
    })
    .then(function (m) {
      setOnline(true);
      if (m.auth) {
        setWho(m);
        loadOnline();
      } else showLogin();
    })
    .catch(function () {
      setOnline(false);
      setOriginal(normalize(clone(window.SITE_DATA)));
      begin();
    });
}
