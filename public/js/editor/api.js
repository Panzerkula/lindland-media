// Talking to the server about accounts and messages.
import { showLogin } from "./login.js";

export function api(method, url, body) {
  return fetch(url, {
    method: method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).then(function (r) {
    if (r.status === 401 && url.indexOf("/me/password") < 0) {
      showLogin();
      throw new Error("Please log in again");
    }
    return r
      .json()
      .catch(function () {
        return {};
      })
      .then(function (j) {
        if (!r.ok) throw new Error(j.error || "Something went wrong");
        return j;
      });
  });
}
