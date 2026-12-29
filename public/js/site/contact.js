// The contact form: sends the message to the server (or to a form service if one is set in the editor).
import { site_content } from "./state.js";
import { byId } from "./dom.js";

export function bindForm() {
  var form = site_content.contact.form,
    token = "";
  // A signed timestamp from the server; together with the hidden field it keeps bots out.
  if (!form.endpoint && location.protocol !== "file:")
    fetch("/api/contact-token", { cache: "no-store" })
      .then(function (response) {
        return response.json();
      })
      .then(function (result) {
        token = result.token || "";
      })
      .catch(function () {});
  byId("cs").onclick = function () {
    var button = byId("cs"),
      name = byId("cn").value.trim(),
      email = byId("ce").value.trim(),
      message = byId("cm").value.trim(),
      status_text = byId("cx");
    if (!name || !message) {
      status_text.textContent = form.missing;
      return;
    }
    if (location.protocol === "file:" && !form.endpoint) {
      status_text.textContent = form.demo;
      return;
    }
    var url = form.endpoint || "/api/contact",
      body = { name: name, email: email, message: message };
    if (!form.endpoint) {
      body.website = byId("ch").value;
      body.token = token;
    }
    button.disabled = true;
    status_text.textContent = "";
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    })
      .then(function (response) {
        if (response.ok) {
          status_text.textContent = form.ok;
          byId("cn").value = byId("ce").value = byId("cm").value = "";
          return;
        }
        return response
          .json()
          .catch(function () {
            return {};
          })
          .then(function (result) {
            status_text.textContent =
              result.error === "invalid"
                ? form.invalid || form.missing
                : result.error === "links"
                  ? form.tooManyLinks || form.error
                  : result.error === "wait"
                    ? form.wait || form.error
                    : result.error === "limit"
                      ? form.limit || form.error
                      : form.error;
            if (result.error === "wait")
              fetch("/api/contact-token", { cache: "no-store" })
                .then(function (token_response) {
                  return token_response.json();
                })
                .then(function (token_result) {
                  token = token_result.token || "";
                })
                .catch(function () {});
          });
      })
      .catch(function () {
        status_text.textContent = form.error;
      })
      .then(function () {
        button.disabled = false;
      });
  };
}
