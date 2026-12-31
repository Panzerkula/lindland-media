// Who is logged in, the Users window and "My password".
import { byId, createElement, createButton } from "./util.js";
import { is_online } from "./state.js";
import { callApi } from "./api.js";
import { updateMessageCount } from "./inbox.js";

// ---- accounts ----
export function showUser(user) {
  byId("who").textContent =
    user && user.name
      ? user.name + (user.role === "owner" ? " (owner)" : "")
      : "";
  byId("usersbtn").hidden = !(is_online && user && user.role === "owner");
  byId("pwbtn").hidden = !(is_online && user && !user.env);
}
export function refreshUser() {
  fetch("/api/me", { cache: "no-store" })
    .then(function (response) {
      return response.json();
    })
    .then(function (user) {
      showUser(user);
      updateMessageCount();
    });
}
export function createInput(type, placeholder, autocomplete) {
  var input = createElement("input");
  input.type = type;
  input.placeholder = placeholder;
  if (autocomplete) input.autocomplete = autocomplete;
  return input;
}
export function openUsers() {
  var box = byId("ub");
  byId("ut").textContent = "Users";
  byId("usr").hidden = false;
  function load() {
    callApi("GET", "/api/users")
      .then(function (list) {
        box.innerHTML = "";
        var table = createElement("table");
        table.innerHTML = "<tr><th>Username</th><th>Role</th><th></th></tr>";
        list.forEach(function (user) {
          var row = createElement("tr");
          row.appendChild(createElement("td", 0, user.username));
          row.appendChild(createElement("td", 0, user.role));
          var cell = createElement("td");
          cell.appendChild(
            createButton("New password", "g s", function () {
              var new_password = prompt(
                "New password for " +
                  user.username +
                  " (at least 10 characters):",
              );
              if (!new_password) return;
              callApi("PUT", "/api/users/" + user.id, {
                password: new_password,
              })
                .then(function () {
                  message.textContent =
                    "Password changed for " + user.username + ".";
                })
                .catch(function (error) {
                  alert(error.message);
                });
            }),
          );
          cell.appendChild(
            createButton(
              user.role === "owner" ? "Make editor" : "Make owner",
              "g s",
              function () {
                callApi("PUT", "/api/users/" + user.id, {
                  role: user.role === "owner" ? "editor" : "owner",
                })
                  .then(load)
                  .catch(function (error) {
                    alert(error.message);
                  });
              },
            ),
          );
          cell.appendChild(
            createButton("Delete", "g s", function () {
              if (
                confirm(
                  "Delete the account " +
                    user.username +
                    "? They will be logged out immediately.",
                )
              )
                callApi("DELETE", "/api/users/" + user.id)
                  .then(load)
                  .catch(function (error) {
                    alert(error.message);
                  });
            }),
          );
          row.appendChild(cell);
          table.appendChild(row);
        });
        if (!list.length) {
          var empty_row = createElement("tr");
          empty_row.appendChild(createElement("td", 0, "No accounts yet."));
          table.appendChild(empty_row);
        }
        box.appendChild(table);
        var message = createElement("div", "ok");
        box.appendChild(message);
        box.appendChild(
          createElement(
            "div",
            "hint",
            "Editors can change content and upload images. Owners can also manage accounts. The main admin login (server password) always works and can't be removed here.",
          ),
        );
        box.appendChild(createElement("h3", 0, "Add an account"));
        var form = createElement("form"),
          username_input = createInput(
            "text",
            "Username (a-z, 0-9, . - _)",
            "off",
          ),
          password_input = createInput(
            "text",
            "Password (at least 10 characters)",
            "off",
          ),
          role_select = createElement("select");
        role_select.innerHTML =
          '<option value="editor">Editor</option><option value="owner">Owner</option>';
        username_input.autocapitalize = "none";
        username_input.spellcheck = false;
        var submit_button = createElement("button", 0, "Create account"),
          feedback = createElement("div", "err");
        form.appendChild(username_input);
        form.appendChild(password_input);
        form.appendChild(role_select);
        form.appendChild(submit_button);
        form.appendChild(feedback);
        form.onsubmit = function (event) {
          event.preventDefault();
          feedback.textContent = "";
          callApi("POST", "/api/users", {
            username: username_input.value,
            password: password_input.value,
            role: role_select.value,
          })
            .then(load)
            .catch(function (error) {
              feedback.textContent = error.message;
            });
        };
        box.appendChild(form);
      })
      .catch(function (error) {
        box.textContent = error.message;
      });
  }
  load();
}
export function openMyPassword() {
  var box = byId("ub");
  byId("ut").textContent = "My password";
  byId("usr").hidden = false;
  box.innerHTML = "";
  var form = createElement("form"),
    current_input = createInput(
      "password",
      "Current password",
      "current-password",
    ),
    new_input = createInput(
      "password",
      "New password (at least 10 characters)",
      "new-password",
    ),
    submit_button = createElement("button", 0, "Change password"),
    feedback = createElement("div", "err");
  form.appendChild(current_input);
  form.appendChild(new_input);
  form.appendChild(submit_button);
  form.appendChild(feedback);
  form.onsubmit = function (event) {
    event.preventDefault();
    feedback.textContent = "";
    callApi("POST", "/api/me/password", {
      current: current_input.value,
      password: new_input.value,
    })
      .then(function () {
        feedback.className = "ok";
        feedback.textContent =
          "Password changed. Other devices are logged out.";
        current_input.value = new_input.value = "";
      })
      .catch(function (error) {
        feedback.className = "err";
        feedback.textContent = error.message;
      });
  };
  box.appendChild(form);
}
byId("usersbtn").onclick = openUsers;
byId("pwbtn").onclick = openMyPassword;
byId("uc").onclick = function () {
  byId("usr").hidden = true;
};
