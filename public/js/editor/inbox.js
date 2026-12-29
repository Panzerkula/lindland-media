// The inbox: messages from the contact form.
import { byId, createElement, createButton } from "./util.js";
import { is_online } from "./state.js";
import { callApi } from "./api.js";

// ---- inbox (messages from the contact form) ----
export function updateMessageCount() {
  if (!is_online) return;
  callApi("GET", "/api/messages")
    .then(function (inbox) {
      byId("msgbtn").textContent =
        "Messages" + (inbox.unread ? " (" + inbox.unread + ")" : "");
    })
    .catch(function () {});
}
export function openMessages() {
  var box = byId("msgbox");
  byId("msg").hidden = false;
  function load() {
    callApi("GET", "/api/messages")
      .then(function (inbox) {
        box.innerHTML = "";
        byId("msgbtn").textContent =
          "Messages" + (inbox.unread ? " (" + inbox.unread + ")" : "");
        if (!inbox.messages.length) {
          box.appendChild(createElement("div", "hint", "No messages yet."));
          return;
        }
        inbox.messages.forEach(function (message) {
          var message_box = createElement(
            "div",
            "item" + (message.is_read ? "" : " unread"),
          );
          message_box.appendChild(createElement("b", 0, message.name));
          message_box.appendChild(
            createElement(
              "div",
              "mmeta",
              message.email +
                " \u00b7 " +
                new Date(message.created_at).toLocaleString("nb-NO"),
            ),
          );
          message_box.appendChild(
            createElement("div", "mbody", message.message),
          );
          var actions = createElement("div", "mact");
          var reply_link = createElement("a", "btn g s", "Reply");
          reply_link.href =
            "mailto:" +
            message.email +
            "?subject=" +
            encodeURIComponent("Re: Henvendelse via lindlandmedia.no");
          actions.appendChild(reply_link);
          actions.appendChild(
            createButton(
              message.is_read ? "Mark unread" : "Mark read",
              "g s",
              function () {
                callApi("PUT", "/api/messages/" + message.id, {
                  read: !message.is_read,
                })
                  .then(load)
                  .catch(function (error) {
                    alert(error.message);
                  });
              },
            ),
          );
          actions.appendChild(
            createButton("Delete", "g s", function () {
              if (confirm("Delete this message?"))
                callApi("DELETE", "/api/messages/" + message.id)
                  .then(load)
                  .catch(function (error) {
                    alert(error.message);
                  });
            }),
          );
          message_box.appendChild(actions);
          box.appendChild(message_box);
        });
      })
      .catch(function (error) {
        box.textContent = error.message;
      });
  }
  load();
}
byId("msgbtn").onclick = openMessages;
byId("mc").onclick = function () {
  byId("msg").hidden = true;
};
