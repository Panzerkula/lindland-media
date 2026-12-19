// What the editor is working on, shared by its modules.
export let ONLINE = false; // true when the server is there (saving and uploads work)
export let ORIGINAL = null; // the content as last saved
export let data = null; // the content being edited
export function setOnline(v) {
  ONLINE = v;
}
export function setOriginal(v) {
  ORIGINAL = v;
}
export function setData(v) {
  data = v;
}
