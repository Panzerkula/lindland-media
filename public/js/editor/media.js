// Image upload (shrunk in the browser first) and the media library.
import { $, el, btn } from "./util.js";
import { IMAGE, VIDEO } from "./schema.js";
import { ONLINE, ORIGINAL, data } from "./state.js";
import { status } from "./preview.js";
import { showLogin } from "./login.js";

// ---- images ----
export function resizeToBlob(file) {
  return new Promise(function (resolve, reject) {
    if (file.type === "image/gif") return resolve(file);
    var url = URL.createObjectURL(file),
      img = new Image();
    img.onload = function () {
      var max = IMAGE.maxPx,
        s = Math.min(1, max / Math.max(img.width, img.height));
      var c = el("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      // JPEG has no transparency (it turns black), so formats that can have it keep it.
      var type =
        {
          "image/png": "image/png",
          "image/webp": "image/webp",
          "image/svg+xml": "image/png",
        }[file.type] || "image/jpeg";
      c.toBlob(
        function (b) {
          b ? resolve(b) : reject();
        },
        type,
        IMAGE.quality,
      );
    };
    img.onerror = reject;
    img.src = url;
  });
}
export function blobToDataURL(b) {
  return new Promise(function (res) {
    var r = new FileReader();
    r.onload = function () {
      res(r.result);
    };
    r.readAsDataURL(b);
  });
}
export function uploadFile(file, allowVideo) {
  // -> Promise<url>
  var video = /^video\//.test(file.type);
  if (video) {
    if (!allowVideo)
      return Promise.reject(
        new Error("Videos can only be used in the front-page banner."),
      );
    if (!ONLINE)
      return Promise.reject(
        new Error("Videos can only be uploaded in the online editor."),
      );
    if (VIDEO.types.indexOf(file.type) < 0)
      return Promise.reject(new Error("Use an MP4 or WebM video."));
    if (file.size > VIDEO.maxMB * 1048576)
      return Promise.reject(
        new Error(
          "That video is " +
            Math.round(file.size / 1048576) +
            " MB; the limit is " +
            VIDEO.maxMB +
            " MB. Shorten or compress it first (e.g. 1080p, 10\u201315 seconds, no sound).",
        ),
      );
  }
  return (video ? Promise.resolve(file) : resizeToBlob(file)).then(
    function (blob) {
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
    },
  );
}
export function pickAndUpload(onUrl, allowVideo) {
  var f = el("input");
  f.type = "file";
  f.accept = allowVideo ? "image/*," + VIDEO.types.join(",") : "image/*";
  f.onchange = function () {
    if (!f.files[0]) return;
    status(
      /^video\//.test(f.files[0].type) ? "Uploading video…" : "Uploading…",
    );
    uploadFile(f.files[0], allowVideo)
      .then(onUrl)
      .catch(function (e) {
        if (e.message !== "login") alert(e.message || "Upload failed");
        status();
      });
  };
  f.click();
}

// Choose several photos at once. They are uploaded one after the other; onUrl is called for each.
export function pickSeveral(onUrl) {
  var f = el("input");
  f.type = "file";
  f.accept = "image/*";
  f.multiple = true;
  f.onchange = function () {
    var files = Array.prototype.slice.call(f.files),
      failed = [];
    files
      .reduce(function (before, file, i) {
        return before.then(function () {
          status("Uploading photo " + (i + 1) + " of " + files.length + "…");
          return uploadFile(file).then(onUrl, function () {
            failed.push(file.name);
          });
        });
      }, Promise.resolve())
      .then(function () {
        status();
        if (failed.length)
          alert("These could not be uploaded: " + failed.join(", "));
      });
  };
  f.click();
}

// ---- media library (online only) ----
var libTarget = null,
  libVideo = false;
// where = what the picture is for, shown at the top ("Webutvikling › Photo 2 › Image").
export function openLibrary(onPick, allowVideo, where) {
  $("libt").textContent = where ? "Choose for: " + where : "Media library";
  libTarget = onPick || null;
  libVideo = !!allowVideo;
  $("lib").hidden = false;
  refreshLibrary();
}
// All content that may use a file, as text: what is on the site now (someone else may have saved since this
// page was opened), what was there when it was opened, and the unsaved changes here. -> Promise<string>
function contentText() {
  var here = JSON.stringify([ORIGINAL, data]);
  return fetch("/api/content", { cache: "no-store" })
    .then(function (r) {
      return r.ok ? r.text() : "";
    })
    .then(
      function (t) {
        return here + t;
      },
      function () {
        return here;
      },
    );
}
export function refreshLibrary() {
  var g = $("lg"),
    content = "";
  g.innerHTML = "";
  contentText()
    .then(function (t) {
      content = t;
      return fetch("/api/media", { cache: "no-store" });
    })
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
        var vid = /^video\//.test(m.mime),
          used = content.indexOf("/media/" + m.id) >= 0;
        // Picking for a photo field: videos are hidden (they only fit the banner).
        if (vid && libTarget && !libVideo) return;
        var box = el("div", "m"),
          img = el(vid ? "video" : "img");
        if (vid) {
          img.muted = true;
          img.preload = "metadata";
          img.setAttribute("playsinline", "");
          img.src = m.url + "#t=0.1";
        } else img.src = m.url;
        img.alt = "";
        if (libTarget)
          img.onclick = function () {
            libTarget(m.url);
            $("lib").hidden = true;
          };
        var row = el("div");
        row.appendChild(
          el(
            "span",
            0,
            (vid ? "Video, " : "") +
              (m.size > 1048576
                ? (m.size / 1048576).toFixed(1) + " MB"
                : Math.round(m.size / 1024) + " KB"),
          ),
        );
        row.appendChild(
          btn("Delete", "d s", function () {
            if (
              confirm(
                used
                  ? "This " +
                      (vid ? "video" : "picture") +
                      " is IN USE on the site. If you delete it, it will be missing there. Delete it anyway?"
                  : "Delete this " +
                      (vid ? "video" : "picture") +
                      "? It is not used on the site. This cannot be undone.",
              )
            )
              fetch("/api/media/" + m.id, { method: "DELETE" }).then(
                refreshLibrary,
              );
          }),
        );
        box.appendChild(img);
        if (used) box.appendChild(el("span", "used", "In use"));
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
        return uploadFile(f, true);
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
