// What the editor is working on, shared by its modules.
export let is_online = false; // true when the server is there (saving and uploads work)
export let saved_content = null; // the content as last saved
export let edited_content = null; // the content being edited
export function setOnline(value) {
  is_online = value;
}
export function setOriginal(value) {
  saved_content = value;
}
export function setData(value) {
  edited_content = value;
}
