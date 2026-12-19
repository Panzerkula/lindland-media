// Who is logged in, the Users window and "My password".
import { $, el, btn } from "./util.js";
import { ONLINE } from "./state.js";
import { api } from "./api.js";
import { msgCount } from "./inbox.js";

// ---- accounts ----
export function setWho(m) {
  $("who").textContent =
    m && m.name ? m.name + (m.role === "owner" ? " (owner)" : "") : "";
  $("usersbtn").hidden = !(ONLINE && m && m.role === "owner");
  $("pwbtn").hidden = !(ONLINE && m && !m.env);
}
export function whoami() {
  fetch("/api/me", { cache: "no-store" })
    .then(function (r) {
      return r.json();
    })
    .then(function (m) {
      setWho(m);
      msgCount();
    });
}
export function field2(type, ph, ac) {
  var i = el("input");
  i.type = type;
  i.placeholder = ph;
  if (ac) i.autocomplete = ac;
  return i;
}
export function openUsers() {
  var box = $("ub");
  $("ut").textContent = "Users";
  $("usr").hidden = false;
  function load() {
    api("GET", "/api/users")
      .then(function (list) {
        box.innerHTML = "";
        var t = el("table");
        t.innerHTML = "<tr><th>Username</th><th>Role</th><th></th></tr>";
        list.forEach(function (u) {
          var tr = el("tr");
          tr.appendChild(el("td", 0, u.username));
          tr.appendChild(el("td", 0, u.role));
          var td = el("td");
          td.appendChild(
            btn("New password", "g s", function () {
              var pw = prompt(
                "New password for " + u.username + " (at least 10 characters):",
              );
              if (!pw) return;
              api("PUT", "/api/users/" + u.id, { password: pw })
                .then(function () {
                  msg.textContent = "Password changed for " + u.username + ".";
                })
                .catch(function (e) {
                  alert(e.message);
                });
            }),
          );
          td.appendChild(
            btn(
              u.role === "owner" ? "Make editor" : "Make owner",
              "g s",
              function () {
                api("PUT", "/api/users/" + u.id, {
                  role: u.role === "owner" ? "editor" : "owner",
                })
                  .then(load)
                  .catch(function (e) {
                    alert(e.message);
                  });
              },
            ),
          );
          td.appendChild(
            btn("Delete", "g s", function () {
              if (
                confirm(
                  "Delete the account " +
                    u.username +
                    "? They will be logged out immediately.",
                )
              )
                api("DELETE", "/api/users/" + u.id)
                  .then(load)
                  .catch(function (e) {
                    alert(e.message);
                  });
            }),
          );
          tr.appendChild(td);
          t.appendChild(tr);
        });
        if (!list.length) {
          var e = el("tr");
          e.appendChild(el("td", 0, "No accounts yet."));
          t.appendChild(e);
        }
        box.appendChild(t);
        var msg = el("div", "ok");
        box.appendChild(msg);
        box.appendChild(
          el(
            "div",
            "hint",
            "Editors can change content and upload images. Owners can also manage accounts. The main admin login (server password) always works and can't be removed here.",
          ),
        );
        box.appendChild(el("h3", 0, "Add an account"));
        var f = el("form"),
          un = field2("text", "Username (a–z, 0–9, . - _)", "off"),
          pw = field2("text", "Password (at least 10 characters)", "off"),
          role = el("select");
        role.innerHTML =
          '<option value="editor">Editor</option><option value="owner">Owner</option>';
        un.autocapitalize = "none";
        un.spellcheck = false;
        var go = el("button", 0, "Create account"),
          err = el("div", "err");
        f.appendChild(un);
        f.appendChild(pw);
        f.appendChild(role);
        f.appendChild(go);
        f.appendChild(err);
        f.onsubmit = function (ev) {
          ev.preventDefault();
          err.textContent = "";
          api("POST", "/api/users", {
            username: un.value,
            password: pw.value,
            role: role.value,
          })
            .then(load)
            .catch(function (e) {
              err.textContent = e.message;
            });
        };
        box.appendChild(f);
      })
      .catch(function (e) {
        box.textContent = e.message;
      });
  }
  load();
}
export function openMyPassword() {
  var box = $("ub");
  $("ut").textContent = "My password";
  $("usr").hidden = false;
  box.innerHTML = "";
  var f = el("form"),
    cur = field2("password", "Current password", "current-password"),
    nw = field2(
      "password",
      "New password (at least 10 characters)",
      "new-password",
    ),
    go = el("button", 0, "Change password"),
    err = el("div", "err");
  f.appendChild(cur);
  f.appendChild(nw);
  f.appendChild(go);
  f.appendChild(err);
  f.onsubmit = function (ev) {
    ev.preventDefault();
    err.textContent = "";
    api("POST", "/api/me/password", {
      current: cur.value,
      password: nw.value,
    })
      .then(function () {
        err.className = "ok";
        err.textContent = "Password changed. Other devices are logged out.";
        cur.value = nw.value = "";
      })
      .catch(function (e) {
        err.className = "err";
        err.textContent = e.message;
      });
  };
  box.appendChild(f);
}
$("usersbtn").onclick = openUsers;
$("pwbtn").onclick = openMyPassword;
$("uc").onclick = function () {
  $("usr").hidden = true;
};
