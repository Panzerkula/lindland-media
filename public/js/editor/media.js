// Image upload (shrunk in the browser first) and the media library.
import { byId, createElement, createButton } from "./util.js";
import { IMAGE, VIDEO } from "./schema.js";
import { is_online, saved_content, edited_content } from "./state.js";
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
        scale = Math.min(1, max / Math.max(img.width, img.height));
      var canvas = createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      // JPEG has no transparency (it turns black), so formats that can have it keep it.
      var type =
        {
          "image/png": "image/png",
          "image/webp": "image/webp",
          "image/svg+xml": "image/png",
        }[file.type] || "image/jpeg";
      canvas.toBlob(
        function (blob) {
          blob ? resolve(blob) : reject();
        },
        type,
        IMAGE.quality,
      );
    };
    img.onerror = reject;
    img.src = url;
  });
}
export function blobToDataURL(blob) {
  return new Promise(function (resolve) {
    var reader = new FileReader();
    reader.onload = function () {
      resolve(reader.result);
    };
    reader.readAsDataURL(blob);
  });
}
export function uploadFile(file, allow_video) {
  // -> Promise<url>
  var video = /^video\//.test(file.type);
  if (video) {
    if (!allow_video)
      return Promise.reject(
        new Error("Videos can only be used in the front-page banner."),
      );
    if (!is_online)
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
            " MB. Shorten or compress it first (e.g. 1080p, 10-15 seconds, no sound).",
        ),
      );
  }
  return (video ? Promise.resolve(file) : resizeToBlob(file)).then(
    function (blob) {
      if (!is_online) return blobToDataURL(blob);
      return fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": blob.type },
        body: blob,
      }).then(function (response) {
        if (response.status === 401) {
          showLogin();
          throw new Error("login");
        }
        return response.json().then(function (result) {
          if (!response.ok) throw new Error(result.error || "Upload failed");
          return result.url;
        });
      });
    },
  );
}
export function pickAndUpload(onUrl, allow_video) {
  var file_input = createElement("input");
  file_input.type = "file";
  file_input.accept = allow_video
    ? "image/*," + VIDEO.types.join(",")
    : "image/*";
  file_input.onchange = function () {
    if (!file_input.files[0]) return;
    status(
      /^video\//.test(file_input.files[0].type)
        ? "Uploading video..."
        : "Uploading...",
    );
    uploadFile(file_input.files[0], allow_video)
      .then(onUrl)
      .catch(function (error) {
        if (error.message !== "login") alert(error.message || "Upload failed");
        status();
      });
  };
  file_input.click();
}

// Choose several photos at once. They are uploaded one after the other; onUrl is called for each.
export function pickSeveral(onUrl) {
  var file_input = createElement("input");
  file_input.type = "file";
  file_input.accept = "image/*";
  file_input.multiple = true;
  file_input.onchange = function () {
    var files = Array.prototype.slice.call(file_input.files),
      failed = [];
    files
      .reduce(function (before, file, index) {
        return before.then(function () {
          status(
            "Uploading photo " + (index + 1) + " of " + files.length + "...",
          );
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
  file_input.click();
}

// ---- media library (online only) ----
var onLibraryPick = null,
  library_allows_video = false;
// where = what the picture is for, shown at the top ("Webutvikling > Photo 2 > Image").
export function openLibrary(onPick, allow_video, where) {
  byId("libt").textContent = where ? "Choose for: " + where : "Media library";
  onLibraryPick = onPick || null;
  library_allows_video = !!allow_video;
  byId("lib").hidden = false;
  refreshLibrary();
}
// All content that may use a file, as text: what is on the site now (someone else may have saved since this
// page was opened), what was there when it was opened, and the unsaved changes here. -> Promise<string>
function contentText() {
  var local_content = JSON.stringify([saved_content, edited_content]);
  return fetch("/api/content", { cache: "no-store" })
    .then(function (response) {
      return response.ok ? response.text() : "";
    })
    .then(
      function (text) {
        return local_content + text;
      },
      function () {
        return local_content;
      },
    );
}
export function refreshLibrary() {
  var grid = byId("lg"),
    content = "";
  grid.innerHTML = "";
  contentText()
    .then(function (text) {
      content = text;
      return fetch("/api/media", { cache: "no-store" });
    })
    .then(function (response) {
      if (response.status === 401) {
        showLogin();
        throw 0;
      }
      return response.json();
    })
    .then(function (list) {
      if (!list.length)
        grid.appendChild(
          createElement("div", "hint", "No images yet. Click Upload."),
        );
      list.forEach(function (file) {
        var is_video_file = /^video\//.test(file.mime),
          is_used = content.indexOf("/media/" + file.id) >= 0;
        // Picking for a photo field: videos are hidden (they only fit the banner).
        if (is_video_file && onLibraryPick && !library_allows_video) return;
        var tile = createElement("div", "m"),
          picture = createElement(is_video_file ? "video" : "img");
        if (is_video_file) {
          picture.muted = true;
          picture.preload = "metadata";
          picture.setAttribute("playsinline", "");
          picture.src = file.url + "#t=0.1";
        } else picture.src = file.url + "?w=480"; // (a small version, if there is one)
        picture.alt = "";
        if (onLibraryPick)
          picture.onclick = function () {
            onLibraryPick(file.url);
            byId("lib").hidden = true;
          };
        var row = createElement("div");
        row.appendChild(
          createElement(
            "span",
            0,
            (is_video_file ? "Video, " : "") +
              (file.size > 1048576
                ? (file.size / 1048576).toFixed(1) + " MB"
                : Math.round(file.size / 1024) + " KB"),
          ),
        );
        row.appendChild(
          createButton("Delete", "d s", function () {
            if (
              confirm(
                is_used
                  ? "This " +
                      (is_video_file ? "video" : "picture") +
                      " is IN USE on the site. If you delete it, it will be missing there. Delete it anyway?"
                  : "Delete this " +
                      (is_video_file ? "video" : "picture") +
                      "? It is not used on the site. This cannot be undone.",
              )
            )
              fetch("/api/media/" + file.id, { method: "DELETE" }).then(
                refreshLibrary,
              );
          }),
        );
        tile.appendChild(picture);
        if (is_used) tile.appendChild(createElement("span", "used", "In use"));
        tile.appendChild(row);
        grid.appendChild(tile);
      });
    })
    .catch(function () {});
}
byId("lc").onclick = function () {
  byId("lib").hidden = true;
};
byId("lu").onchange = function () {
  var files = Array.prototype.slice.call(this.files),
    input = this;
  files
    .reduce(function (previous, file) {
      return previous.then(function () {
        return uploadFile(file, true);
      });
    }, Promise.resolve())
    .then(function () {
      input.value = "";
      refreshLibrary();
    })
    .catch(function (error) {
      alert(error.message || "Upload failed");
    });
};
