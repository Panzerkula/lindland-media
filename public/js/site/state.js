// The content being shown, shared by all the modules. The editor's live preview swaps it with setData().
export let site_content = window.SITE_DATA;
export function setData(content) {
  site_content = content;
}

// True when the visitor opened the current project page from the front page (decides where "back" goes).
export let from_home = false;
export function setFromHome(value) {
  from_home = value;
}
