// Visual editor. Online mode (server + Postgres): saves content and uploads images to the server.
// Offline mode (opened as a plain file): embeds images and downloads data.js.
(function () {
  var ONLINE = false,
    ORIGINAL,
    data;
  var DRAFT = "site-editor-draft";
  var $ = function (id) {
    return document.getElementById(id);
  };
  var clone = function (o) {
    return JSON.parse(JSON.stringify(o));
  };

  // ---- friendly names & hints (edit freely) ----
  var SECTIONS = {
    brand: "Site name & footer",
    nav: "Menu",
    hero: "Front page banner",
    about: "About me (front page)",
    services: "Services (front page)",
    quote: "Quote",
    portfolio: "Portfolio page",
    contact: "Contact page",
  };
  var VIEW = {
    brand: "hjem",
    nav: "hjem",
    hero: "hjem",
    about: "hjem",
    services: "hjem",
    quote: "hjem",
    portfolio: "portefolje",
    contact: "kontakt",
  };
  var LABELS = {
    name: "Name",
    tagline: "Tagline",
    footer: "Footer text",
    label: "Text",
    title: "Title",
    text: "Text",
    cta: "Button",
    href: "Link",
    paragraphs: "Paragraphs",
    image: "Image",
    imageAlt: "Image description",
    items: "Items",
    intro: "Intro text",
    buttonLabel: "Button text on cards",
    posts: "Posts",
    emptyTitle: "Title when empty",
    emptyText: "Text when empty",
    phone: "Phone",
    email: "E-mail",
    links: "Links",
    form: "Contact form",
    author: "Author",
    color: "Placeholder colour",
    endpoint: "Form service URL (optional)",
    invalid: "Message: invalid input",
    tooManyLinks: "Message: too many links",
    wait: "Message: wait a moment",
    limit: "Message: too many sent",
    ok: "Message: sent",
    demo: "Message: demo mode",
    missing: "Message: missing fields",
    error: "Message: error",
    submit: "Send button",
    message: "Message field label",
    id: "Page id (do not change)",
    images: "More banner images",
    interval: "Seconds per banner image",
    slug: "Page address",
    body: "Page text",
    gallery: "Photos",
    videos: "Videos",
    caption: "Caption",
    url: "Video link",
    backLabel: "Back-link text (from portfolio page)",
    backLabelHome: "Back-link text (from front page)",
    notFound: "Text if page is missing",
    logoLight: "Logo (light mode)",
    logoDark: "Logo (dark mode)",
    logoAlt: "Logo description",
    faviconLight: "Favicon (light mode)",
    faviconDark: "Favicon (dark mode)",
  };
  var HINTS = {
    faviconLight:
      "The little icon in the browser tab, used when the visitor\u2019s browser is in light mode. Square image, at least 256 px; a PNG with a transparent background works best. Trim away empty space around the logo so it stays readable at 16 px.",
    faviconDark:
      "Same, for browsers in dark mode (usually a light-coloured icon). If you only set one, it is used for both.",
    slug: "Short name used in the web address, e.g. webutvikling. Leave empty to create it from the title.",
    body: "The text on this project\u2019s page. Leave a blank line between paragraphs.",
    videos: "Paste YouTube or Vimeo links.",
    gallery: "Photos shown on this project\u2019s page, in this order.",
    images:
      "Add more photos here and the banner fades between them (together with image 1).",
    interval: "How long each photo is shown, 2–60 seconds.",
    href: "Where the button goes, e.g. /kontakt (a page on this site) or https://example.com",
    image:
      "Optional. A photo used as the background of the box (the title is shown on top).",
    "hero.image": "The first photo in the front-page banner.",
    "hero.images.image":
      "Another banner photo. It fades in after the one before it.",
    "about.image": "The portrait shown next to the About text.",
    "portfolio.items.text":
      "Short line shown on this project\u2019s card in the portfolio list. It is not shown on the project\u2019s own page.",
    "portfolio.items.image":
      "Optional. Background photo of this project\u2019s card in the portfolio list (title on top). Also the wide banner at the top of the project\u2019s own page.",
    "portfolio.items.gallery.image":
      "A photo on this project\u2019s page. Visitors can click it to see it full size, so upload the full-resolution file.",
    "portfolio.items.gallery.caption":
      "Optional. Shown when the visitor hovers over the photo, and under it in the full-size view.",
    color: "Colour of the box shown when there is no image",
    endpoint:
      "Leave empty: messages are saved here in the editor under Messages. Only fill in to use Formspree/Netlify instead.",
  };
  // What an untitled entry in a list is called ("Photo 3" instead of "Item 3").
  var ITEM_NAME = {
    "portfolio.items.gallery": "Photo",
    "portfolio.items.videos": "Video",
    "hero.images": "Photo",
  };
  var COLORS = { "": "Blue", b: "Purple", c: "Green", d: "Orange" };
  var TEMPLATES = {
    "portfolio.items.gallery": { image: "", caption: "" },
    "portfolio.items.videos": { url: "" },
    "hero.images": { image: "" },
    "services.items": { title: "", text: "", image: "", color: "" },
    "portfolio.items": {
      title: "",
      text: "",
      image: "",
      color: "",
      slug: "",
      body: "",
      gallery: [],
      videos: [],
    },
    "contact.links": { label: "", href: "" },
    "about.paragraphs": "",
  };
  // Fields the editor always offers, even if the saved content / data.js on the server predates them.
  // (When you add a new field to data.js, add it here too.)
  var DEFAULTS = {
    brand: { faviconLight: "", faviconDark: "" },
    hero: { images: [], interval: "5" },
    portfolio: {
      backLabelHome: "\u2190 Hjem",
      backLabel: "\u2190 Portef\u00f8lje",
      notFound: "Fant ikke dette prosjektet.",
    },
  };
  var ITEM_DEFAULTS = { slug: "", body: "", gallery: [], videos: [] }; // for every portfolio item
  var SERVICE_DEFAULTS = { image: "" }; // for every front-page service card
  var HIDE = { "portfolio.items.href": 1 }; // old field, no longer used
  function normalize(d) {
    delete d.blog; // the blog page was removed
    if (d.nav)
      d.nav = d.nav.filter(function (n) {
        return n.id !== "blogg";
      });
    fillMissing(d, DEFAULTS);
    ((d.services && d.services.items) || []).forEach(function (it) {
      fillMissing(it, SERVICE_DEFAULTS);
    });
    ((d.portfolio && d.portfolio.items) || []).forEach(function (it) {
      fillMissing(it, ITEM_DEFAULTS);
    });
    return d;
  }
  // Display order of fields inside a section (the database returns keys in its own order).
  var ORDER = {
    hero: ["title", "text", "image", "images", "interval", "cta"],
    portfolio: [
      "title",
      "intro",
      "buttonLabel",
      "backLabel",
      "backLabelHome",
      "notFound",
      "items",
    ],
    "services.items": ["title", "text", "image", "color"],
    "portfolio.items": [
      "title",
      "text",
      "image",
      "color",
      "slug",
      "body",
      "gallery",
      "videos",
    ],
  };
  function keysOf(path, o) {
    var ks = Object.keys(o),
      ord = ORDER[path];
    if (!ord) return ks;
    return ks.sort(function (a, b) {
      var i = ord.indexOf(a),
        j = ord.indexOf(b);
      return (i < 0 ? 99 : i) - (j < 0 ? 99 : j);
    });
  }
  var FIXED = { nav: 1 };
  var LONG = { text: 1, intro: 1, emptyText: 1, body: 1 };

  var open = {},
    timer;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function btn(label, cls, fn) {
    var b = el("button", cls, label);
    b.type = "button";
    b.onclick = fn;
    return b;
  }
  function cap(s) {
    return (
      s.charAt(0).toUpperCase() +
      s
        .slice(1)
        .replace(/([A-Z])/g, " $1")
        .toLowerCase()
    );
  }
  function tmpl(path, sample) {
    if (TEMPLATES[path] !== undefined) return clone(TEMPLATES[path]);
    if (sample && typeof sample === "object") {
      var o = {};
      Object.keys(sample).forEach(function (k) {
        o[k] = "";
      });
      return o;
    }
    return "";
  }
  function isDirty() {
    return JSON.stringify(data) !== JSON.stringify(ORIGINAL);
  }

  // ---- change handling ----
  function changed() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      try {
        localStorage.setItem(DRAFT, JSON.stringify(data));
      } catch (e) {}
      sendPreview();
      status();
    }, 150);
  }
  function sendPreview() {
    var w = $("pv").contentWindow;
    if (w) w.postMessage({ type: "site-preview", data: data }, "*");
  }
  function status(msg) {
    var kb = Math.round(JSON.stringify(data).length / 1024);
    $("status").textContent =
      msg ||
      (isDirty() ? "Unsaved changes" : "Saved") +
        (ONLINE ? "" : " · data.js ≈ " + kb + " KB");
  }

  // ---- images ----
  function resizeToBlob(file) {
    return new Promise(function (resolve, reject) {
      if (file.type === "image/gif") return resolve(file);
      var url = URL.createObjectURL(file),
        img = new Image();
      img.onload = function () {
        var max = 1600,
          s = Math.min(1, max / Math.max(img.width, img.height));
        var c = el("canvas");
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var type = file.type === "image/png" ? "image/png" : "image/jpeg";
        c.toBlob(
          function (b) {
            b ? resolve(b) : reject();
          },
          type,
          0.85,
        );
      };
      img.onerror = reject;
      img.src = url;
    });
  }
  function blobToDataURL(b) {
    return new Promise(function (res) {
      var r = new FileReader();
      r.onload = function () {
        res(r.result);
      };
      r.readAsDataURL(b);
    });
  }
  function uploadFile(file) {
    // -> Promise<url>
    return resizeToBlob(file).then(function (blob) {
      if (!ONLINE) return blobToDataURL(blob);
      return fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": blob.type },
        body: blob,
      }).then(function (r) {
        if (r.status === 401) {
          showLogin();
          throw new Error("login");
        }
        return r.json().then(function (j) {
          if (!r.ok) throw new Error(j.error || "Upload failed");
          return j.url;
        });
      });
    });
  }
  function pickAndUpload(onUrl) {
    var f = el("input");
    f.type = "file";
    f.accept = "image/*";
    f.onchange = function () {
      if (!f.files[0]) return;
      status("Uploading…");
      uploadFile(f.files[0])
        .then(onUrl)
        .catch(function (e) {
          if (e.message !== "login") alert(e.message || "Upload failed");
          status();
        });
    };
    f.click();
  }

  // ---- media library (online only) ----
  var libTarget = null;
  function openLibrary(onPick) {
    libTarget = onPick || null;
    $("lib").hidden = false;
    refreshLibrary();
  }
  function refreshLibrary() {
    var g = $("lg");
    g.innerHTML = "";
    fetch("/api/media", { cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) {
          showLogin();
          throw 0;
        }
        return r.json();
      })
      .then(function (list) {
        if (!list.length)
          g.appendChild(el("div", "hint", "No images yet. Click Upload."));
        list.forEach(function (m) {
          var box = el("div", "m"),
            img = el("img");
          img.src = m.url;
          img.alt = "";
          if (libTarget)
            img.onclick = function () {
              libTarget(m.url);
              $("lib").hidden = true;
            };
          var row = el("div");
          row.appendChild(el("span", 0, Math.round(m.size / 1024) + " KB"));
          row.appendChild(
            btn("Delete", "d s", function () {
              if (
                confirm(
                  "Delete this image? Any place using it will show a broken image.",
                )
              )
                fetch("/api/media/" + m.id, { method: "DELETE" }).then(
                  refreshLibrary,
                );
            }),
          );
          box.appendChild(img);
          box.appendChild(row);
          g.appendChild(box);
        });
      })
      .catch(function () {});
  }
  $("lc").onclick = function () {
    $("lib").hidden = true;
  };
  $("lu").onchange = function () {
    var files = Array.prototype.slice.call(this.files),
      input = this;
    files
      .reduce(function (p, f) {
        return p.then(function () {
          return uploadFile(f);
        });
      }, Promise.resolve())
      .then(function () {
        input.value = "";
        refreshLibrary();
      })
      .catch(function (e) {
        alert(e.message || "Upload failed");
      });
  };

  // ---- form builder ----
  function field(parent, key, path, label) {
    if (HIDE[path]) return document.createDocumentFragment();
    var v = parent[key];
    if (Array.isArray(v)) return list(parent, key, path, label);
    if (v && typeof v === "object") {
      var fs = el("fieldset");
      fs.appendChild(el("legend", 0, label || LABELS[key] || cap(key)));
      Object.keys(v).forEach(function (k) {
        fs.appendChild(field(v, k, path + "." + k));
      });
      return fs;
    }
    var name = typeof key === "number" ? "" : key;
    if (path === "hero.image") label = "Banner image 1 (front page)";
    var f = el("div", "f");
    f.appendChild(el("label", 0, label || LABELS[name] || cap(String(name))));
    if (name === "image" || /^(logo|favicon)(Light|Dark)$/.test(name)) {
      var box = el("div", "img");
      if (v) {
        var pic = el("img");
        pic.src = v;
        box.appendChild(pic);
      }
      if (v && v.indexOf("data:") === 0)
        box.appendChild(el("span", "hint", "Embedded photo"));
      else {
        var t = el("input");
        t.type = "text";
        t.value = v || "";
        t.placeholder = "/media/… or img/photo.jpg";
        t.style.maxWidth = "220px";
        t.oninput = function () {
          parent[key] = t.value;
          changed();
        };
        t.onchange = rebuild;
        box.appendChild(t);
      }
      var set = function (u) {
        parent[key] = u;
        rebuild();
        changed();
      };
      box.appendChild(
        btn("Upload", "g s", function () {
          pickAndUpload(set);
        }),
      );
      if (ONLINE)
        box.appendChild(
          btn("Library", "g s", function () {
            openLibrary(set);
          }),
        );
      if (v)
        box.appendChild(
          btn("Remove", "d s", function () {
            set("");
          }),
        );
      f.appendChild(box);
    } else if (name === "color") {
      var sel = el("select");
      Object.keys(COLORS).forEach(function (k) {
        var o = el("option", 0, COLORS[k]);
        o.value = k;
        if (k === v) o.selected = true;
        sel.appendChild(o);
      });
      sel.onchange = function () {
        parent[key] = sel.value;
        changed();
      };
      f.appendChild(sel);
    } else {
      var long = LONG[name] || typeof key === "number" || (v && v.length > 70);
      var inp = long ? el("textarea") : el("input");
      if (!long) inp.type = "text";
      inp.value = v == null ? "" : v;
      if (name === "id") inp.readOnly = true;
      inp.oninput = function () {
        parent[key] = inp.value;
        changed();
      };
      f.appendChild(inp);
    }
    var hint = HINTS[path] || HINTS[name]; // a hint for this exact spot wins over one for the field name
    if (hint) f.appendChild(el("div", "hint", hint));
    return f;
  }

  function list(parent, key, path, label) {
    var arr = parent[key],
      wrap = el("fieldset"),
      fixed = FIXED[path];
    wrap.appendChild(el("legend", 0, label || LABELS[key] || cap(key)));
    if (!arr.length) wrap.appendChild(el("div", "hint", "Nothing here yet."));
    arr.forEach(function (item, i) {
      var box = el("div", "item"),
        h = el("div", "h");
      var title =
        (item &&
          typeof item === "object" &&
          (item.title || item.label || item.caption || item.url)) ||
        (typeof item === "string" ? item.slice(0, 30) : "") ||
        (ITEM_NAME[path] || "Item") + " " + (i + 1);
      h.appendChild(el("b", 0, i + 1 + ". " + title));
      if (!fixed) {
        h.appendChild(
          btn("↑", "g s", function () {
            if (i > 0) {
              arr.splice(i - 1, 0, arr.splice(i, 1)[0]);
              rebuild();
              changed();
            }
          }),
        );
        h.appendChild(
          btn("↓", "g s", function () {
            if (i < arr.length - 1) {
              arr.splice(i + 1, 0, arr.splice(i, 1)[0]);
              rebuild();
              changed();
            }
          }),
        );
        h.appendChild(
          btn("Delete", "d s", function () {
            if (confirm("Delete this item?")) {
              arr.splice(i, 1);
              rebuild();
              changed();
            }
          }),
        );
      }
      box.appendChild(h);
      if (item && typeof item === "object")
        keysOf(path, item).forEach(function (k) {
          box.appendChild(field(item, k, path + "." + k));
        });
      else box.appendChild(field(arr, i, path + "." + i, "Text"));
      wrap.appendChild(box);
    });
    if (!fixed)
      wrap.appendChild(
        btn("+ Add", "g", function () {
          arr.push(tmpl(path, arr[0]));
          rebuild();
          changed();
        }),
      );
    return wrap;
  }

  function rebuild() {
    var form = $("form"),
      y = window.scrollY;
    form.innerHTML = "";
    Object.keys(data).forEach(function (k) {
      var d = el("details", "sec");
      if (open[k]) d.open = true;
      d.appendChild(el("summary", 0, SECTIONS[k] || cap(k)));
      var inner = el("div", "in");
      d.appendChild(inner);
      var v = data[k];
      if (Array.isArray(v) || typeof v !== "object")
        inner.appendChild(field(data, k, k));
      else
        keysOf(k, v).forEach(function (kk) {
          inner.appendChild(field(v, kk, k + "." + kk));
        });
      d.addEventListener("toggle", function () {
        open[k] = d.open;
        if (d.open && VIEW[k]) {
          try {
            $("pv").contentWindow.postMessage(
              {
                type: "site-nav",
                path: VIEW[k] === "hjem" ? "/" : "/" + VIEW[k],
              },
              location.origin,
            );
          } catch (e) {}
        }
      });
      form.appendChild(d);
    });
    window.scrollTo(0, y);
  }

  // ---- toolbar ----
  function download() {
    var js =
      "// Generated by the site editor (admin.html). Replace js/data.js with this file.\nwindow.SITE_DATA = " +
      JSON.stringify(data, null, 2) +
      ";\n";
    var a = el("a");
    a.href = URL.createObjectURL(new Blob([js], { type: "text/javascript" }));
    a.download = "data.js";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  function save() {
    if (!ONLINE) return download();
    status("Saving…");
    fetch("/api/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(function (r) {
        if (r.status === 401) {
          showLogin();
          return;
        }
        if (!r.ok) throw new Error();
        ORIGINAL = clone(data);
        try {
          localStorage.removeItem(DRAFT);
        } catch (e) {}
        status("Saved ✓ – the live site is updated");
      })
      .catch(function () {
        status("Could not save. Check your connection and try again.");
      });
  }
  $("save").onclick = save;
  $("bk").onclick = download; // online mode: saves the current content as a data.js file
  $("reset").onclick = function () {
    if (!confirm("Discard all unsaved changes?")) return;
    try {
      localStorage.removeItem(DRAFT);
    } catch (e) {}
    data = clone(ORIGINAL);
    rebuild();
    sendPreview();
    status();
  };
  $("libbtn").onclick = function () {
    openLibrary(null);
  };
  $("out").onclick = function () {
    fetch("/api/logout", { method: "POST" }).then(function () {
      location.reload();
    });
  };
  $("pv").addEventListener("load", sendPreview);
  window.addEventListener("beforeunload", function (e) {
    if (ONLINE && isDirty()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });

  // ---- login ----
  function showLogin() {
    $("login").hidden = false;
    ($("un").value ? $("pw") : $("un")).focus();
  }
  $("lf").onsubmit = function (e) {
    e.preventDefault();
    fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: $("un").value,
        password: $("pw").value,
      }),
    })
      .then(function (r) {
        return r.json().then(function (j) {
          if (!r.ok) throw new Error(j.error);
        });
      })
      .then(function () {
        $("login").hidden = true;
        $("pw").value = "";
        $("le").textContent = "";
        whoami();
        if (!data) loadOnline();
      })
      .catch(function (err) {
        $("le").textContent = err.message || "Login failed";
      });
  };

  // ---- accounts ----
  function setWho(m) {
    $("who").textContent =
      m && m.name ? m.name + (m.role === "owner" ? " (owner)" : "") : "";
    $("usersbtn").hidden = !(ONLINE && m && m.role === "owner");
    $("pwbtn").hidden = !(ONLINE && m && !m.env);
  }
  function whoami() {
    fetch("/api/me", { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (m) {
        setWho(m);
        msgCount();
      });
  }
  function api(method, url, body) {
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
  function field2(type, ph, ac) {
    var i = el("input");
    i.type = type;
    i.placeholder = ph;
    if (ac) i.autocomplete = ac;
    return i;
  }
  function openUsers() {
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
                  "New password for " +
                    u.username +
                    " (at least 10 characters):",
                );
                if (!pw) return;
                api("PUT", "/api/users/" + u.id, { password: pw })
                  .then(function () {
                    msg.textContent =
                      "Password changed for " + u.username + ".";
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
  function openMyPassword() {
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

  // ---- inbox (messages from the contact form) ----
  function msgCount() {
    if (!ONLINE) return;
    api("GET", "/api/messages")
      .then(function (j) {
        $("msgbtn").textContent =
          "Messages" + (j.unread ? " (" + j.unread + ")" : "");
      })
      .catch(function () {});
  }
  function openMessages() {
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

  // ---- start ----
  function begin() {
    data = clone(ORIGINAL);
    try {
      var saved = localStorage.getItem(DRAFT);
      if (
        saved &&
        saved !== JSON.stringify(ORIGINAL) &&
        confirm("Restore your unsaved draft from last time?")
      )
        data = normalize(JSON.parse(saved));
    } catch (e) {}
    $("save").textContent = ONLINE ? "Save & publish" : "Download data.js";
    $("libbtn").hidden =
      $("out").hidden =
      $("bk").hidden =
      $("msgbtn").hidden =
        !ONLINE;
    msgCount();
    $("help").innerHTML = ONLINE
      ? "<b>How it works:</b> edit the fields, upload photos where they belong, and watch the preview. Click <b>Save &amp; publish</b> to put it on the live site."
      : "<b>Offline mode:</b> edit, then click <b>Download data.js</b> and replace <code>js/data.js</code> on your site. (Run the server to get saving and uploads.)";
    rebuild();
    status();
  }
  function fillMissing(t, d) {
    // add fields that are new in data.js but not yet in the saved content
    Object.keys(d).forEach(function (k) {
      if (t[k] === undefined) t[k] = clone(d[k]);
      else if (
        t[k] &&
        d[k] &&
        typeof t[k] === "object" &&
        typeof d[k] === "object" &&
        !Array.isArray(t[k]) &&
        !Array.isArray(d[k])
      )
        fillMissing(t[k], d[k]);
    });
    return t;
  }
  function loadOnline() {
    fetch("/api/content", { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (j) {
        ORIGINAL = normalize(fillMissing(j, window.SITE_DATA));
        begin();
      });
  }
  fetch("/api/me", { cache: "no-store" })
    .then(function (r) {
      return r.ok ? r.json() : Promise.reject();
    })
    .then(function (m) {
      ONLINE = true;
      if (m.auth) {
        setWho(m);
        loadOnline();
      } else showLogin();
    })
    .catch(function () {
      ONLINE = false;
      ORIGINAL = normalize(clone(window.SITE_DATA));
      begin();
    });
})();
