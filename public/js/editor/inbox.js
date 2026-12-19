// The inbox: messages from the contact form.
import { $, el, btn } from "./util.js";
import { ONLINE } from "./state.js";
import { api } from "./api.js";

// ---- inbox (messages from the contact form) ----
export function msgCount() {
  if (!ONLINE) return;
  api("GET", "/api/messages")
    .then(function (j) {
      $("msgbtn").textContent =
        "Messages" + (j.unread ? " (" + j.unread + ")" : "");
    })
    .catch(function () {});
}
export function openMessages() {
  var box = $("msgbox");
  $("msg").hidden = false;
  function load() {
    api("GET", "/api/messages")
      .then(function (j) {
        box.innerHTML = "";
        $("msgbtn").textContent =
          "Messages" + (j.unread ? " (" + j.unread + ")" : "");
        if (!j.messages.length) {
          box.appendChild(el("div", "hint", "No messages yet."));
          return;
        }
        j.messages.forEach(function (m) {
          var c = el("div", "item" + (m.is_read ? "" : " unread"));
          c.appendChild(el("b", 0, m.name));
          c.appendChild(
            el(
              "div",
              "mmeta",
              m.email +
                " \u00b7 " +
                new Date(m.created_at).toLocaleString("nb-NO"),
            ),
          );
          c.appendChild(el("div", "mbody", m.message));
          var act = el("div", "mact");
          var reply = el("a", "btn g s", "Reply");
          reply.href =
            "mailto:" +
            m.email +
            "?subject=" +
            encodeURIComponent("Re: Henvendelse via lindlandmedia.no");
          act.appendChild(reply);
          act.appendChild(
            btn(m.is_read ? "Mark unread" : "Mark read", "g s", function () {
              api("PUT", "/api/messages/" + m.id, { read: !m.is_read })
                .then(load)
                .catch(function (e) {
                  alert(e.message);
                });
            }),
          );
          act.appendChild(
            btn("Delete", "g s", function () {
              if (confirm("Delete this message?"))
                api("DELETE", "/api/messages/" + m.id)
                  .then(load)
                  .catch(function (e) {
                    alert(e.message);
                  });
            }),
          );
          c.appendChild(act);
          box.appendChild(c);
        });
      })
      .catch(function (e) {
        box.textContent = e.message;
      });
  }
  load();
}
$("msgbtn").onclick = openMessages;
$("mc").onclick = function () {
  $("msg").hidden = true;
};
