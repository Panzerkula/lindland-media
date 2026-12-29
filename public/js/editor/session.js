// Start-up: find out if the server is there, load the content, show the form.
import { byId, clone, fillMissing } from "./util.js";
import { DRAFT } from "./schema.js";
import {
  is_online,
  saved_content,
  setOnline,
  setOriginal,
  setData,
} from "./state.js";
import { status, sendPreview } from "./preview.js";
import { showLogin } from "./login.js";
import { normalize } from "./form.js";
import { rebuild } from "./screens.js";
import { showUser } from "./accounts.js";
import { updateMessageCount } from "./inbox.js";

// ---- start ----
export function startEditing() {
  setData(clone(saved_content));
  try {
    var saved = localStorage.getItem(DRAFT);
    if (
      saved &&
      saved !== JSON.stringify(saved_content) &&
      confirm("Restore your unsaved draft from last time?")
    )
      setData(normalize(JSON.parse(saved)));
  } catch (error) {}
  byId("save").textContent = is_online ? "Save & publish" : "Download data.js";
  byId("libbtn").hidden =
    byId("out").hidden =
    byId("bk").hidden =
    byId("msgbtn").hidden =
      !is_online;
  updateMessageCount();
  byId("help").hidden = is_online;
  byId("help").innerHTML =
    "<b>Offline mode:</b> edit, then click <b>Download data.js</b> and replace <code>js/data.js</code> on your site. (Run the server to get saving and uploads.)";
  rebuild();
  sendPreview();
  status();
}
export function loadOnline() {
  fetch("/api/content", { cache: "no-store" })
    .then(function (response) {
      return response.json();
    })
    .then(function (content) {
      setOriginal(normalize(fillMissing(content, window.SITE_DATA)));
      startEditing();
    });
}
// Find out whether the server is there; if so show the login or load the content, else work offline.
export function boot() {
  fetch("/api/me", { cache: "no-store" })
    .then(function (response) {
      return response.ok ? response.json() : Promise.reject();
    })
    .then(function (user) {
      setOnline(true);
      if (user.auth) {
        showUser(user);
        loadOnline();
      } else showLogin();
    })
    .catch(function () {
      setOnline(false);
      setOriginal(normalize(clone(window.SITE_DATA)));
      startEditing();
    });
}
