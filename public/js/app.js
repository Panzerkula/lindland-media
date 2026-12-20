// Logic only. Content comes from window.SITE_DATA (js/data.js).
(function () {
  var D = window.SITE_DATA;
  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    var d = document.createElement("div");
    d.textContent = s == null ? "" : s;
    return d.innerHTML.replace(/"/g, "&quot;");
  };
  // Safe CSS url() for a user-supplied image path
  var cssUrl = function (u) {
    return (
      "url('" +
      String(u).replace(/['"()\\\s]/g, function (c) {
        return (
          "%" + ("0" + c.charCodeAt(0).toString(16)).slice(-2).toUpperCase()
        );
      }) +
      "')"
    );
  };

  // ---------- addresses ----------
  // The site uses real paths (/portefolje/foto). Content may still contain old-style "#kontakt" links; both work.
  function link(h) {
    h = String(h || "");
    if (h.charAt(0) !== "#") return h;
    h = h.slice(1).replace(/^\//, "");
    return h === "" || h === "hjem" ? "/" : "/" + h;
  }

  // ---------- templates ----------
  // A card with a photo shows only the photo (no title on it); without a photo it shows a coloured box with the title.
  function media(item) {
    return item.image
      ? '<div class="ph photo"><img src="' +
          esc(item.image) +
          '" alt="' +
          esc(item.title) +
          '"></div>'
      : '<div class="ph ' +
          esc(item.color || "") +
          '">' +
          esc(item.title) +
          "</div>";
  }
  function card(item, btnLabel, whole) {
    return (
      (whole && item.href
        ? '<a class="card link" href="' + esc(link(item.href)) + '">'
        : '<div class="card">') +
      media(item) +
      '<div class="t"><h3>' +
      esc(item.title) +
      "</h3><p>" +
      esc(item.text) +
      "</p>" +
      (btnLabel
        ? '<a class="btn" href="' +
          esc(link(item.href || "#kontakt")) +
          '">' +
          esc(btnLabel) +
          "</a>"
        : "") +
      "</div>" +
      (whole && item.href ? "</a>" : "</div>")
    );
  }
  // The portfolio page that belongs to a front-page category: same title, otherwise same position.
  function portfolioLink(cat, n) {
    var its = D.portfolio.items,
      ss = slugs(its),
      t = String(cat.title).trim().toLowerCase();
    var k = its
      .map(function (x) {
        return String(x.title).trim().toLowerCase();
      })
      .indexOf(t);
    if (k < 0) k = n < its.length ? n : -1;
    return k >= 0 ? "#portefolje/" + ss[k] : "";
  }
  function section(cls, inner) {
    return (
      '<section class="' +
      cls +
      '"><div class="w">' +
      inner +
      "</div></section>"
    );
  }

  // All banner photos, in order: the "image" field first, then the extra "images" list.
  function heroImages(h) {
    return [h.image]
      .concat(
        (h.images || []).map(function (o) {
          return o && o.image;
        }),
      )
      .filter(Boolean);
  }

  // ---------- portfolio pages ----------
  function slugify(t) {
    return String(t || "")
      .toLowerCase()
      .replace(/æ/g, "ae")
      .replace(/ø/g, "o")
      .replace(/å/g, "a")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
  // One unique page address per portfolio item: the "slug" field, or made from the title.
  function slugs(items) {
    var seen = {};
    return items.map(function (it) {
      var base = slugify(it.slug || it.title) || "prosjekt",
        s = base,
        k = 2;
      while (seen[s]) s = base + "-" + k++;
      seen[s] = 1;
      return s;
    });
  }
  function videoHtml(url) {
    url = String(url || "").trim();
    if (!url) return "";
    var m,
      src = "";
    if (
      (m =
        /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(
          url,
        ))
    )
      src = "https://www.youtube-nocookie.com/embed/" + m[1];
    else if ((m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url)))
      src = "https://player.vimeo.com/video/" + m[1];
    if (src)
      return (
        '<iframe class="pf-video" src="' +
        src +
        '" loading="lazy" allowfullscreen title="Video" referrerpolicy="strict-origin-when-cross-origin"></iframe>'
      );
    return /^https?:\/\//i.test(url)
      ? '<p><a class="l" href="' +
          esc(url) +
          '" target="_blank" rel="noopener">' +
          esc(url) +
          "</a></p>"
      : "";
  }
  function projectView(slug) {
    var p = D.portfolio,
      i = slugs(p.items).indexOf(slug);
    // Back goes to the front page if the visitor came from there, otherwise to the portfolio list.
    var back = fromHome
      ? '<a class="back" href="/">' + esc(p.backLabelHome || "← Hjem") + "</a>"
      : '<a class="back" href="/portefolje">' +
        esc(p.backLabel || "← Portefølje") +
        "</a>";
    if (i < 0)
      return section(
        "",
        back +
          "<h2>" +
          esc(p.title) +
          "</h2><p>" +
          esc(p.notFound || "Fant ikke dette prosjektet.") +
          "</p>",
      );
    var it = p.items[i];
    var paras = String(it.body || "")
      .split(/\n\s*\n/)
      .map(function (t) {
        return t.trim();
      })
      .filter(Boolean);
    var gal = (it.gallery || []).filter(function (x) {
      return x && x.image;
    });
    return section(
      "",
      back +
        "<h2>" +
        esc(it.title) +
        "</h2>" +
        (it.image
          ? '<img class="pf-cover" src="' +
            esc(it.image) +
            '" alt="' +
            esc(it.title) +
            '">'
          : "") +
        (paras.length
          ? '<div class="pf-body">' +
            paras
              .map(function (t) {
                return "<p>" + esc(t).replace(/\n/g, "<br>") + "</p>";
              })
              .join("") +
            "</div>"
          : "") +
        (it.videos || [])
          .map(function (v) {
            return videoHtml(v && v.url);
          })
          .join("") +
        (gal.length
          ? '<div class="pf-gallery">' +
            gal
              .map(function (x) {
                return (
                  '<figure tabindex="0" role="button" aria-label="' +
                  esc("Åpne bilde" + (x.caption ? ": " + x.caption : "")) +
                  '"><img src="' +
                  esc(x.image) +
                  '" alt="' +
                  esc(x.caption || it.title) +
                  '" loading="lazy">' +
                  (x.caption
                    ? "<figcaption>" + esc(x.caption) + "</figcaption>"
                    : "") +
                  "</figure>"
                );
              })
              .join("") +
            "</div>"
          : "") +
        '<p><a class="btn" href="' +
        esc(link(D.about.cta.href)) +
        '">' +
        esc(D.about.cta.label) +
        "</a></p>",
    );
  }

  // ---------- views (each returns HTML) ----------
  var views = {
    hjem: function () {
      var h = D.hero,
        a = D.about,
        s = D.services,
        q = D.quote;
      return (
        '<div class="w"><div class="hero' +
        (heroImages(h).length ? " has-img" : "") +
        '">' +
        (heroImages(h).length
          ? '<div class="hero-clip"><div class="hero-bg" data-src="' +
            esc(heroImages(h)[0]) +
            '" data-interval="' +
            esc(h.interval) +
            '">' +
            heroImages(h)
              .map(function (u, i) {
                return (
                  '<div class="hero-slide' +
                  (i ? "" : " on") +
                  '" data-src="' +
                  esc(u) +
                  '" style="--hero-img:' +
                  esc(cssUrl(u)) +
                  '"></div>'
                );
              })
              .join("") +
            "</div></div>"
          : "") +
        '<div class="cap"><h1>' +
        esc(h.title) +
        "</h1><p>" +
        esc(h.text) +
        '</p><a class="btn" href="' +
        esc(link(h.cta.href)) +
        '">' +
        esc(h.cta.label) +
        "</a></div></div></div>" +
        section(
          "",
          '<div class="two">' +
            (a.image
              ? '<img class="ph" src="' +
                esc(a.image) +
                '" alt="' +
                esc(a.imageAlt) +
                '" style="object-fit:cover">'
              : '<div class="ph">' + esc(a.imageAlt) + "</div>") +
            '<div class="x"><h2>' +
            esc(a.title) +
            "</h2>" +
            a.paragraphs
              .map(function (p) {
                return "<p>" + esc(p) + "</p>";
              })
              .join("") +
            '<a class="btn" href="' +
            esc(link(a.cta.href)) +
            '">' +
            esc(a.cta.label) +
            "</a></div></div>",
        ) +
        section(
          "",
          "<h2>" +
            esc(s.title) +
            '</h2><div class="grid">' +
            s.items
              .map(function (i, n) {
                return card(
                  {
                    title: i.title,
                    text: i.text,
                    image: i.image,
                    color: i.color,
                    href: portfolioLink(i, n),
                  },
                  "",
                  true,
                );
              })
              .join("") +
            "</div>",
        ) +
        section(
          "",
          "<blockquote>“" +
            esc(q.text) +
            "”<br><b>– " +
            esc(q.author) +
            "</b></blockquote>",
        )
      );
    },
    portefolje: function (slug) {
      var p = D.portfolio;
      if (slug) return projectView(slug);
      var ss = slugs(p.items),
        cats = D.services.items;
      // The portfolio cards mirror the front-page categories: same title (or same position) = same photo.
      var catImage = function (i, n) {
        var c =
          cats.filter(function (x) {
            return (
              String(x.title).trim().toLowerCase() ===
              String(i.title).trim().toLowerCase()
            );
          })[0] || cats[n];
        return (c && c.image) || i.image;
      };
      return section(
        "",
        "<h2>" +
          esc(p.title) +
          '</h2><p style="color:var(--mute)">' +
          esc(p.intro) +
          '</p><div class="grid">' +
          p.items
            .map(function (i, n) {
              return card(
                {
                  title: i.title,
                  text: i.text,
                  image: catImage(i, n),
                  color: i.color,
                  href: "/portefolje/" + ss[n],
                },
                p.buttonLabel,
              );
            })
            .join("") +
          "</div>",
      );
    },
    kontakt: function () {
      var c = D.contact,
        f = c.form;
      return section(
        "",
        '<div class="two"><div class="x"><h2>' +
          esc(c.title) +
          '</h2><p>Telefon: <a class="l" href="tel:' +
          esc(c.phone.replace(/\s/g, "")) +
          '">' +
          esc(c.phone) +
          '</a><br>Mail: <a class="l" href="mailto:' +
          esc(c.email) +
          '">' +
          esc(c.email) +
          "</a><br>" +
          c.links
            .map(function (l) {
              return (
                '<a class="l" href="' +
                esc(link(l.href)) +
                '">' +
                esc(l.label) +
                "</a>"
              );
            })
            .join(" · ") +
          "</p></div>" +
          '<div class="x"><label>' +
          esc(f.name) +
          '<input id="cn"></label><label>' +
          esc(f.email) +
          '<input id="ce" type="email" autocomplete="email"></label>' +
          '<div class="hp" aria-hidden="true"><label>Nettsted<input id="ch" tabindex="-1" autocomplete="off"></label></div>' +
          "<label>" +
          esc(f.message) +
          '<textarea id="cm" rows="4"></textarea></label>' +
          '<button class="btn" id="cs" style="border:0;cursor:pointer">' +
          esc(f.submit) +
          '</button><p id="cx" style="color:var(--acc)"></p></div></div>',
      );
    },
  };

  // ---------- shell ----------
  function renderShell() {
    D.nav = D.nav.filter(function (n) {
      return views[n.id];
    }); // ignore menu entries for pages that no longer exist (e.g. old saved "Blogg")
    var b = D.brand,
      light = b.logoLight,
      dark = b.logoDark;
    if (light || dark) {
      // image logo; one image is used for both modes if only one is set
      var alt = esc(b.logoAlt || b.name);
      $("logo").innerHTML =
        light && dark
          ? '<img class="logo-light" src="' +
            esc(light) +
            '" alt="' +
            alt +
            '"><img class="logo-dark" src="' +
            esc(dark) +
            '" alt="' +
            alt +
            '">'
          : '<img src="' + esc(light || dark) + '" alt="' + alt + '">';
    } else {
      $("logo").innerHTML =
        esc(b.name) + "<small>" + esc(b.tagline) + "</small>";
    }
    $("links").innerHTML = D.nav
      .map(function (n) {
        return (
          '<a href="' +
          (n.id === "hjem" ? "/" : "/" + n.id) +
          '" data-v="' +
          n.id +
          '">' +
          esc(n.label) +
          "</a>"
        );
      })
      .join("");
    $("foot").textContent = D.brand.footer;
  }

  // ---------- router ----------
  // Swipe direction between pages follows the order of the menu.
  // Moving to a page further right in the menu: new content slides in from the right (and vice versa).
  // To flip it, change SWIPE_FLIP to true.
  var SWIPE_FLIP = false,
    prevIdx = -1,
    fromHome = false,
    lastId = "",
    lastKey = "";
  function swipe(dir) {
    var m = $("app");
    m.classList.remove("in-right", "in-left");
    void m.offsetWidth; // restart the animation
    m.classList.add(dir > 0 !== SWIPE_FLIP ? "in-right" : "in-left");
    m.addEventListener("animationend", function done() {
      m.classList.remove("in-right", "in-left");
      m.removeEventListener("animationend", done);
    });
  }

  // ---------- fade in from the left while scrolling ----------
  var REVEAL =
    ".hero .cap, .hero-bg, .pf-cover, .pf-body p, .pf-video, .pf-gallery figure, section .w > h2, section .w > p, .card, .two .ph, .two .x, blockquote";
  var reduceMotion =
    window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var io = null,
    revealToken = 0;
  // Resolves true when an image is downloaded and decoded, false if it fails or takes longer than 4 s.
  // Successful loads are remembered; failures are retried next time.
  var preloaded = {};
  function preload(url) {
    if (preloaded[url]) return preloaded[url];
    return (preloaded[url] = new Promise(function (resolve) {
      var im = new Image(),
        t = setTimeout(function () {
          finish(false);
        }, 4000);
      function finish(ok) {
        clearTimeout(t);
        if (!ok) delete preloaded[url];
        resolve(ok);
      }
      im.onload = function () {
        (im.decode ? im.decode() : Promise.resolve()).then(
          function () {
            finish(true);
          },
          function () {
            finish(true);
          },
        );
      };
      im.onerror = function () {
        finish(false);
      };
      im.src = url;
    }));
  }
  // The banner shows only the page background while its photo loads. If the photo can't be loaded,
  // fall back to the blue gradient so the white banner text stays readable.
  function guardHero() {
    var bg = $("app").querySelector(".hero-bg");
    if (!bg) return;
    var hero = bg.parentNode.parentNode;
    preload(bg.getAttribute("data-src")).then(function (ok) {
      if (!ok && hero.isConnected) hero.classList.add("no-img");
    });
  }
  function reveal() {
    if (io) io.disconnect();
    var token = ++revealToken;
    if (reduceMotion || !("IntersectionObserver" in window)) return;
    var obs = (io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          var el = en.target;
          obs.unobserve(el);
          el.classList.add("shown");
          el.addEventListener("transitionend", function done(e) {
            if (e.target !== el) return;
            el.classList.remove("rv", "shown");
            el.style.transitionDelay = "";
            el.removeEventListener("transitionend", done);
          });
        });
      },
      { threshold: 0.01, rootMargin: "0px 0px -8% 0px" },
    ));
    var app = $("app"),
      bg = app.querySelector(".hero-bg");
    // The banner photo and its text start fading together, once the photo is ready.
    var gate = bg ? preload(bg.getAttribute("data-src")) : null; // (same promise guardHero() uses)
    app.querySelectorAll(REVEAL).forEach(function (el) {
      el.classList.add("rv");
      if (el.classList.contains("card")) {
        // small stagger between neighbouring cards
        var i = Array.prototype.indexOf.call(el.parentNode.children, el);
        el.style.transitionDelay = Math.min(i, 5) * 80 + "ms";
      }
      if (gate && (el === bg || el.matches(".hero .cap"))) {
        gate.then(function () {
          if (token === revealToken) obs.observe(el);
        });
      } else obs.observe(el);
    });
  }

  // ---------- banner slideshow (crossfade) ----------
  var slideTimer = null,
    slideGen = 0;
  function startSlides() {
    clearInterval(slideTimer);
    slideTimer = null;
    var gen = ++slideGen,
      app = $("app"),
      bg = app.querySelector(".hero-bg");
    var slides = app.querySelectorAll(".hero-slide");
    if (!bg || slides.length < 2 || reduceMotion) return;
    var secs = parseFloat(bg.getAttribute("data-interval"));
    secs = secs >= 2 ? Math.min(secs, 60) : 5;
    var n = slides.length,
      cur = 0,
      want = 1,
      busy = false;
    preload(slides[0].getAttribute("data-src")).then(function () {
      // start counting once the first photo is up
      if (gen !== slideGen) return;
      for (var i = 1; i < n; i++) preload(slides[i].getAttribute("data-src")); // warm the cache for the rest
      slideTimer = setInterval(function () {
        if (gen !== slideGen) return clearInterval(slideTimer);
        if (document.hidden || busy) return;
        busy = true;
        var target = want;
        preload(slides[target].getAttribute("data-src")).then(function (ok) {
          busy = false;
          if (gen !== slideGen) return;
          want = (target + 1) % n;
          if (want === cur) want = (want + 1) % n;
          if (!ok) return; // broken photo: skip it
          slides[cur].classList.remove("on");
          slides[target].classList.add("on");
          cur = target;
        });
      }, secs * 1000);
    });
  }

  // ---------- mobile menu ----------
  function setMenu(open) {
    $("links").classList.toggle("open", open);
    $("mb").setAttribute("aria-expanded", open ? "true" : "false");
  }

  // Card photos fade in once loaded; until then (or if one fails) the card shows its plain colour.
  function cardPhotos() {
    document.querySelectorAll(".ph.photo img").forEach(function (im) {
      var ok = function () {
        im.classList.add("on");
      };
      if (im.complete && im.naturalWidth) ok();
      else im.onload = ok;
    });
  }
  // Project photos sit in even rows: each one is as wide as its own proportions need, so rows fill the page width.
  function galleryLayout() {
    document.querySelectorAll(".pf-gallery img").forEach(function (im) {
      var fig = im.parentNode;
      var set = function () {
        if (im.naturalWidth && im.naturalHeight)
          fig.style.setProperty(
            "--ar",
            (im.naturalWidth / im.naturalHeight).toFixed(3),
          );
      };
      if (im.complete) set();
      else im.addEventListener("load", set);
    });
  }
  // ---------- photo viewer: click a project photo to flip through them full size ----------
  var lb = null,
    lbItems = [],
    lbAt = 0,
    lbFrom = null,
    lbToken = 0;
  function lbBuild() {
    lb = document.createElement("div");
    lb.id = "lb";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.setAttribute("aria-label", "Bildevisning");
    lb.innerHTML =
      '<div class="lb-stage"><img alt="" draggable="false"></div>' +
      '<button type="button" class="lb-x" aria-label="Lukk">\u00d7</button>' +
      '<button type="button" class="lb-nav lb-prev" aria-label="Forrige bilde">\u2039</button>' +
      '<button type="button" class="lb-nav lb-next" aria-label="Neste bilde">\u203a</button>' +
      '<div class="lb-cap" aria-live="polite"><span class="lb-n"></span><span class="lb-t"></span></div>';
    document.body.appendChild(lb);
    lb.querySelector(".lb-x").onclick = lbClose;
    lb.querySelector(".lb-prev").onclick = function () {
      lbGo(-1);
    };
    lb.querySelector(".lb-next").onclick = function () {
      lbGo(1);
    };
    // a click on the dark area (not on the photo or a button) closes it
    lb.addEventListener("click", function (e) {
      if (e.target === lb || e.target.classList.contains("lb-stage")) lbClose();
    });
    // keep the page behind from scrolling
    lb.addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
      },
      { passive: false },
    );
    // swipe left/right on touch screens
    var sx = 0,
      sy = 0,
      multi = false;
    lb.addEventListener(
      "touchstart",
      function (e) {
        multi = e.touches.length > 1;
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      },
      { passive: true },
    );
    lb.addEventListener(
      "touchend",
      function (e) {
        if (multi || !e.changedTouches.length) return;
        var dx = e.changedTouches[0].clientX - sx,
          dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5)
          lbGo(dx < 0 ? 1 : -1);
      },
      { passive: true },
    );
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") lbClose();
      else if (e.key === "ArrowRight") lbGo(1);
      else if (e.key === "ArrowLeft") lbGo(-1);
      else if (e.key === "Tab") {
        // keep keyboard focus inside the viewer
        var b = Array.prototype.filter.call(
          lb.querySelectorAll("button"),
          function (x) {
            return x.offsetParent !== null;
          },
        );
        var i = b.indexOf(document.activeElement);
        e.preventDefault();
        b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus();
        return;
      } else if (e.key === " " || e.key === "Spacebar") {
        if (document.activeElement.tagName !== "BUTTON") e.preventDefault();
        return;
      } else return;
      e.preventDefault();
    });
  }
  // Show photo number i. The full uploaded file is used, scaled down only to fit the window.
  function lbShow(i) {
    var n = lbItems.length;
    lbAt = (i + n) % n;
    var it = lbItems[lbAt],
      im = lb.querySelector(".lb-stage img"),
      token = ++lbToken;
    lb.classList.add("loading");
    lb.querySelector(".lb-n").textContent = n > 1 ? lbAt + 1 + " / " + n : "";
    lb.querySelector(".lb-t").textContent = it.caption;
    lb.querySelector(".lb-cap").classList.toggle("empty", !it.caption && n < 2);
    var show = function () {
      if (token !== lbToken) return;
      im.alt = it.caption || "";
      im.src = it.src;
      lb.classList.remove("loading");
    };
    preload(it.src).then(show); // swap once the file is ready, so the old photo fades out cleanly
    if (n > 1) {
      preload(lbItems[(lbAt + 1) % n].src); // warm up the neighbours
      preload(lbItems[(lbAt + n - 1) % n].src);
    }
  }
  function lbGo(d) {
    if (lbItems.length > 1) lbShow(lbAt + d);
  }
  function lbOpen(items, i) {
    if (!lb) lbBuild();
    lbItems = items;
    lbFrom = document.activeElement;
    lb.classList.toggle("single", items.length < 2);
    lb.classList.add("open");
    lbShow(i);
    lb.querySelector(".lb-x").focus();
  }
  function lbClose() {
    if (!lb || !lb.classList.contains("open")) return;
    lbToken++;
    lb.classList.remove("open");
    lb.querySelector(".lb-stage img").removeAttribute("src");
    if (lbFrom && document.body.contains(lbFrom)) lbFrom.focus();
    lbFrom = null;
  }
  function galleryClicks() {
    var app = $("app");
    var open = function (fig) {
      var figs = Array.prototype.slice.call(
        fig.parentNode.querySelectorAll("figure"),
      );
      lbOpen(
        figs.map(function (f) {
          var c = f.querySelector("figcaption");
          return {
            src: f.querySelector("img").getAttribute("src"),
            caption: c ? c.textContent : "",
          };
        }),
        figs.indexOf(fig),
      );
    };
    app.addEventListener("click", function (e) {
      var f = e.target.closest && e.target.closest(".pf-gallery figure");
      if (f) open(f);
    });
    app.addEventListener("keydown", function (e) {
      var f = e.target.closest && e.target.closest(".pf-gallery figure");
      if (f && e.target === f && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        open(f);
      }
    });
  }
  function route(skipFx) {
    lbClose();
    setMenu(false);
    var parts = location.pathname.split("/").filter(Boolean),
      id = parts[0] || "hjem",
      param = "";
    try {
      param = decodeURIComponent(parts.slice(1).join("/"));
    } catch (e) {}
    if (!views[id]) {
      id = "hjem";
      param = "";
    }
    // position = menu order, plus 1 for a detail page, so list -> detail swipes forward and back again swipes back
    var pos =
      D.nav
        .map(function (x) {
          return x.id;
        })
        .indexOf(id) *
        10 +
      (param ? 1 : 0);
    var dir = prevIdx >= 0 && pos !== prevIdx ? (pos > prevIdx ? 1 : -1) : 0;
    prevIdx = pos;
    var key = id + "/" + param;
    if (key !== lastKey) {
      fromHome = lastId === "hjem";
      lastId = id;
      lastKey = key;
    } // (a live-preview refresh keeps the same page)
    $("app").innerHTML = views[id](param);
    guardHero();
    cardPhotos();
    galleryLayout();
    startSlides();
    if (!skipFx) reveal(); // must run before swipe(): swipe forces a layout pass, so the hidden start state has to be in place first
    if (dir) swipe(dir);
    document.querySelectorAll("#links a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-v") === id);
    });
    var n = D.nav.filter(function (x) {
      return x.id === id;
    })[0];
    var pre = n && id !== "hjem" ? n.label + " – " : "";
    if (id === "portefolje" && param) {
      var k = slugs(D.portfolio.items).indexOf(param);
      if (k >= 0) pre = D.portfolio.items[k].title + " – ";
    }
    document.title =
      id === "hjem"
        ? D.brand.name + (D.brand.tagline ? " – " + D.brand.tagline : "")
        : pre + D.brand.name; // (the server sends the same titles)
    if (id === "kontakt") bindForm();
    window.scrollTo(0, 0);
  }

  // ---------- contact form ----------
  function bindForm() {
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

  // ---------- theme ----------
  function isDark() {
    var t = document.documentElement.getAttribute("data-theme");
    return (
      t === "dark" || (!t && matchMedia("(prefers-color-scheme:dark)").matches)
    );
  }
  function syncSwitch() {
    var b = $("th");
    if (b) b.setAttribute("aria-checked", isDark() ? "true" : "false");
  }
  function toggleTheme() {
    var r = document.documentElement,
      dark = isDark();
    var apply = function () {
      r.setAttribute("data-theme", dark ? "light" : "dark");
      syncSwitch();
    };
    if (reduceMotion) return apply();
    // Best: the browser crossfades the whole page (also the logo swap). Fallback: fade the colours.
    if (document.startViewTransition) {
      document.startViewTransition(apply);
      return;
    }
    clearTimeout(themeTimer);
    r.classList.add("theme-fade");
    apply();
    themeTimer = setTimeout(function () {
      r.classList.remove("theme-fade");
    }, 450);
  }
  var themeTimer = null;

  // ---------- init ----------
  function start() {
    renderShell();
    galleryClicks();
    $("th").onclick = toggleTheme;
    syncSwitch();
    try {
      matchMedia("(prefers-color-scheme:dark)").addEventListener(
        "change",
        syncSwitch,
      );
    } catch (e) {}
    $("mb").onclick = function (e) {
      e.stopPropagation();
      setMenu(!$("links").classList.contains("open"));
    };
    document.addEventListener("click", function (e) {
      if (!$("links").contains(e.target)) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
    window.addEventListener("popstate", function () {
      route();
    });
    // Links inside the site change the address without reloading the page.
    document.addEventListener("click", function (e) {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      )
        return;
      var a = e.target.closest && e.target.closest("a");
      if (!a || a.target || a.hasAttribute("download")) return;
      var h = a.getAttribute("href");
      if (!h || h.charAt(0) !== "/" || h.charAt(1) === "/") return;
      var u = new URL(a.href),
        first = u.pathname.split("/").filter(Boolean)[0] || "hjem";
      if (u.origin !== location.origin || !views[first]) return; // other addresses (e.g. /admin) load normally
      e.preventDefault();
      if (u.pathname === location.pathname) {
        window.scrollTo(0, 0);
        return;
      }
      history.pushState(null, "", u.pathname);
      route();
    });
    // Old addresses such as /#portefolje/foto become /portefolje/foto.
    var old = /^#\/?([^\/]+)(\/.*)?$/.exec(location.hash);
    if (
      old &&
      (location.pathname === "/" || /\/index\.html$/.test(location.pathname))
    ) {
      try {
        history.replaceState(
          null,
          "",
          views[old[1]] && old[1] !== "hjem"
            ? "/" + old[1] + (old[2] || "")
            : "/",
        );
      } catch (e) {}
    }
    route();
  }

  // Live preview: the editor (admin.html) sends draft content to this page.
  window.addEventListener("message", function (e) {
    var m = e.data;
    if (
      m &&
      m.type === "site-nav" &&
      e.origin === location.origin &&
      typeof m.path === "string"
    ) {
      // editor: show another page
      try {
        history.pushState(null, "", m.path);
      } catch (x) {}
      route(true);
      return;
    }
    if (m && m.type === "site-preview" && m.data) {
      var y = window.scrollY;
      D = m.data;
      renderShell();
      route(true);
      window.scrollTo(0, y);
    }
  });

  // Content comes from the server (/api/content). If that is unavailable
  // (e.g. opened as a plain file), fall back to js/data.js.
  var timeout = new Promise(function (_, rej) {
    setTimeout(rej, 4000);
  });
  Promise.race([
    fetch("/api/content", { cache: "no-store" }).then(function (r) {
      return r.ok ? r.json() : Promise.reject();
    }),
    timeout,
  ])
    .then(function (j) {
      if (j && typeof j === "object") D = j;
    })
    .catch(function () {})
    .then(start);
})();
