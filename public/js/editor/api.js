// Talking to the server about accounts and messages.
import { showLogin } from "./login.js";

export function callApi(method, url, body) {
  return fetch(url, {
    method: method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  }).then(function (response) {
    if (response.status === 401 && url.indexOf("/me/password") < 0) {
      showLogin();
      throw new Error("Please log in again");
    }
    return response
      .json()
      .catch(function () {
        return {};
      })
      .then(function (result) {
        if (!response.ok)
          throw new Error(result.error || "Something went wrong");
        return result;
      });
  });
}
