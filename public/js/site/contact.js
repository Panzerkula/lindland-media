// The contact form: sends the message to the server (or to a form service if one is set in the editor).
import { D } from "./state.js";
import { $ } from "./dom.js";

export function bindForm() {
  var f = D.contact.form,
    token = "";
  // A signed timestamp from the server; together with the hidden field it keeps bots out.
  if (!f.endpoint && location.protocol !== "file:")
    fetch("/api/contact-token", { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (j) {
        token = j.token || "";
      })
      .catch(function () {});
  $("cs").onclick = function () {
    var btn = $("cs"),
      name = $("cn").value.trim(),
      email = $("ce").value.trim(),
      msg = $("cm").value.trim(),
      out = $("cx");
    if (!name || !msg) {
      out.textContent = f.missing;
      return;
    }
    if (location.protocol === "file:" && !f.endpoint) {
      out.textContent = f.demo;
      return;
    }
    var url = f.endpoint || "/api/contact",
      body = { name: name, email: email, message: msg };
    if (!f.endpoint) {
      body.website = $("ch").value;
      body.token = token;
    }
    btn.disabled = true;
    out.textContent = "";
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    })
      .then(function (r) {
        if (r.ok) {
          out.textContent = f.ok;
          $("cn").value = $("ce").value = $("cm").value = "";
          return;
        }
        return r
          .json()
          .catch(function () {
            return {};
          })
          .then(function (j) {
            out.textContent =
              j.error === "invalid"
                ? f.invalid || f.missing
                : j.error === "links"
                  ? f.tooManyLinks || f.error
                  : j.error === "wait"
                    ? f.wait || f.error
                    : j.error === "limit"
                      ? f.limit || f.error
                      : f.error;
            if (j.error === "wait")
              fetch("/api/contact-token", { cache: "no-store" })
                .then(function (x) {
                  return x.json();
                })
                .then(function (t) {
                  token = t.token || "";
                })
                .catch(function () {});
          });
      })
      .catch(function () {
        out.textContent = f.error;
      })
      .then(function () {
        btn.disabled = false;
      });
  };
}
