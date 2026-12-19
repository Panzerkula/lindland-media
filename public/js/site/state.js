// The content being shown, shared by all the modules. The editor's live preview swaps it with setData().
export let D = window.SITE_DATA;
export function setData(d) {
  D = d;
}

// True when the visitor opened the current project page from the front page (decides where "back" goes).
export let fromHome = false;
export function setFromHome(v) {
  fromHome = v;
}
