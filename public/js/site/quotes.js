// The quotes on the front page. When there are more than fit, they move along one step at a time on
// their own, starting when the visitor has scrolled down to them. Two show at a time, or one on
// phones (the widths are in css/style.css).
import { D } from "./state.js";
import { $, phoneQuery, reduceMotion } from "./dom.js";

var canHover = matchMedia("(hover: hover)"); // a mouse; on touch screens a tap would count as staying there
var timer = null,
  onResize = null,
  seen = null; // watches for the visitor reaching the quotes

export function startQuotes() {
  clearInterval(timer);
  if (onResize) window.removeEventListener("resize", onResize);
  onResize = null;
  if (seen) seen.disconnect();
  seen = null;
  var box = $("app").querySelector(".quotes");
  if (!box) return;
  var quotes = Array.prototype.slice.call(box.children),
    n = quotes.length;
  if (n < 2 || reduceMotion) return; // visitors who ask for less motion see all of them at once

  var view = document.createElement("div"),
    track = document.createElement("div"),
    btn = document.createElement("button");
  view.className = "q-view";
  track.className = "q-track";
  quotes.forEach(function (q) {
    track.appendChild(q);
  });
  // Copies of the first two at the end, so that the row can go round without a visible jump.
  quotes.slice(0, 2).forEach(function (q) {
    var copy = q.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    track.appendChild(copy);
  });
  view.appendChild(track);
  btn.type = "button";
  btn.className = "q-btn";
  box.classList.add("run");
  box.classList.toggle("fits", n === 2); // both fit, except on phones
  box.appendChild(view);
  box.appendChild(btn);

  var all = track.children,
    cur = 0,
    stopped = false; // with the button
  function place(i, animate) {
    track.style.transition = animate ? "" : "none";
    track.style.transform =
      "translateX(" + (all[0].offsetLeft - all[i].offsetLeft) + "px)";
    cur = i;
  }
  function label() {
    var t = stopped ? D.ui.quotesPlay : D.ui.quotesPause;
    btn.classList.toggle("stopped", stopped);
    btn.setAttribute("aria-label", t);
    btn.title = t;
  }
  btn.onclick = function () {
    stopped = !stopped;
    label();
  };
  onResize = function () {
    place(cur, false);
  };
  window.addEventListener("resize", onResize);
  label();
  place(0, false);
  if (document.fonts)
    document.fonts.ready.then(function () {
      if (box.isConnected) place(cur, false); // the sizes may have changed
    });

  var secs = parseFloat(D.quote.interval);
  secs = secs >= 3 ? Math.min(secs, 60) : 7;
  function step() {
    // Stand still while someone is reading with the mouse on it, or is in another tab.
    if (
      stopped ||
      document.hidden ||
      (canHover.matches && view.matches(":hover"))
    )
      return;
    if (n === 2 && !phoneQuery.matches) return place(0, false);
    if (cur === n) {
      place(0, false); // the copies look the same as the start: go back unseen
      void track.offsetWidth;
    }
    place(cur + 1, true);
  }
  function run() {
    timer = setInterval(step, secs * 1000);
  }
  // The first quote stays first until the button under the quotes (so all of the quotes) is on screen.
  if (!("IntersectionObserver" in window)) return run();
  seen = new IntersectionObserver(function (entries, me) {
    if (
      !entries.some(function (en) {
        return en.isIntersecting;
      })
    )
      return;
    me.disconnect();
    run();
  });
  seen.observe(btn);
}
