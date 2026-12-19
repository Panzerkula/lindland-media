// The login box.
import { $ } from "./util.js";
import { data } from "./state.js";
import { whoami } from "./accounts.js";
import { loadOnline } from "./session.js";

// ---- login ----
export function showLogin() {
  $("login").hidden = false;
  ($("un").value ? $("pw") : $("un")).focus();
}
$("lf").onsubmit = function (e) {
  e.preventDefault();
  fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: $("un").value,
      password: $("pw").value,
    }),
  })
    .then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw new Error(j.error);
      });
    })
    .then(function () {
      $("login").hidden = true;
      $("pw").value = "";
      $("le").textContent = "";
      whoami();
      if (!data) loadOnline();
    })
    .catch(function (err) {
      $("le").textContent = err.message || "Login failed";
    });
};
