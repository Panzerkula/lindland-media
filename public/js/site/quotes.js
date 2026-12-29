// The quotes on the front page. When there are more than fit, they move along one step at a time on
// their own, starting when the visitor has scrolled down to them. Two show at a time, or one on
// phones (the widths are in css/style.css).
import { site_content } from "./state.js";
import { byId, phone_query, reduce_motion } from "./dom.js";

var can_hover = matchMedia("(hover: hover)"); // a mouse; on touch screens a tap would count as staying there
var timer = null,
  onResize = null,
  arrival_observer = null; // watches for the visitor reaching the quotes

export function startQuotes() {
  clearInterval(timer);
  if (onResize) window.removeEventListener("resize", onResize);
  onResize = null;
  if (arrival_observer) arrival_observer.disconnect();
  arrival_observer = null;
  var box = byId("app").querySelector(".quotes");
  if (!box) return;
  var quotes = Array.prototype.slice.call(box.children),
    count = quotes.length;
  if (count < 2 || reduce_motion) return; // visitors who ask for less motion see all of them at once

  var viewport = document.createElement("div"),
    track = document.createElement("div"),
    button = document.createElement("button");
  viewport.className = "q-view";
  track.className = "q-track";
  quotes.forEach(function (quote) {
    track.appendChild(quote);
  });
  // Copies of the first two at the end, so that the row can go round without a visible jump.
  quotes.slice(0, 2).forEach(function (quote) {
    var copy = quote.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    track.appendChild(copy);
  });
  viewport.appendChild(track);
  button.type = "button";
  button.className = "q-btn";
  box.classList.add("run");
  box.classList.toggle("fits", count === 2); // both fit, except on phones
  box.appendChild(viewport);
  box.appendChild(button);

  var slots = track.children,
    current_index = 0,
    stopped = false; // with the button
  function moveTo(index, animate) {
    track.style.transition = animate ? "" : "none";
    track.style.transform =
      "translateX(" + (slots[0].offsetLeft - slots[index].offsetLeft) + "px)";
    current_index = index;
  }
  function updateButton() {
    var text = stopped
      ? site_content.ui.quotesPlay
      : site_content.ui.quotesPause;
    button.classList.toggle("stopped", stopped);
    button.setAttribute("aria-label", text);
    button.title = text;
  }
  button.onclick = function () {
    stopped = !stopped;
    updateButton();
  };
  onResize = function () {
    moveTo(current_index, false);
  };
  window.addEventListener("resize", onResize);
  updateButton();
  moveTo(0, false);
  if (document.fonts)
    document.fonts.ready.then(function () {
      if (box.isConnected) moveTo(current_index, false); // the sizes may have changed
    });

  var seconds = parseFloat(site_content.quote.interval);
  seconds = seconds >= 3 ? Math.min(seconds, 60) : 7;
  function showNext() {
    // Stand still while someone is reading with the mouse on it, or is in another tab.
    if (
      stopped ||
      document.hidden ||
      (can_hover.matches && viewport.matches(":hover"))
    )
      return;
    if (count === 2 && !phone_query.matches) return moveTo(0, false);
    if (current_index === count) {
      moveTo(0, false); // the copies look the same as the start: go back unseen
      void track.offsetWidth;
    }
    moveTo(current_index + 1, true);
  }
  function startTimer() {
    timer = setInterval(showNext, seconds * 1000);
  }
  // The first quote stays first until the button under the quotes (so all of the quotes) is on screen.
  if (!("IntersectionObserver" in window)) return startTimer();
  arrival_observer = new IntersectionObserver(function (entries, self) {
    if (
      !entries.some(function (entry) {
        return entry.isIntersecting;
      })
    )
      return;
    self.disconnect();
    startTimer();
  });
  arrival_observer.observe(button);
}
