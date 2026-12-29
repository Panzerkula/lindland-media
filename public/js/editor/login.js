// The login box.
import { byId } from "./util.js";
import { edited_content } from "./state.js";
import { refreshUser } from "./accounts.js";
import { loadOnline } from "./session.js";

// ---- login ----
export function showLogin() {
  byId("login").hidden = false;
  (byId("un").value ? byId("pw") : byId("un")).focus();
}
byId("lf").onsubmit = function (event) {
  event.preventDefault();
  fetch("/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: byId("un").value,
      password: byId("pw").value,
    }),
  })
    .then(function (response) {
      return response.json().then(function (result) {
        if (!response.ok) throw new Error(result.error);
      });
    })
    .then(function () {
      byId("login").hidden = true;
      byId("pw").value = "";
      byId("le").textContent = "";
      refreshUser();
      if (!edited_content) loadOnline();
    })
    .catch(function (err) {
      byId("le").textContent = err.message || "Login failed";
    });
};
