// Image upload (shrunk in the browser first) and the media library.
import { $, el, btn } from "./util.js";
import { IMAGE } from "./schema.js";
import { ONLINE } from "./state.js";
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
      var type = file.type === "image/png" ? "image/png" : "image/jpeg";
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
export function uploadFile(file) {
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
export function pickAndUpload(onUrl) {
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
export function openLibrary(onPick) {
  libTarget = onPick || null;
  $("lib").hidden = false;
  refreshLibrary();
}
export function refreshLibrary() {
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
