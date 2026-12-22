// Entry point of the editor. Each module wires up its own buttons when it loads; this just starts them and boots.
import "./theme.js";
import "./toolbar.js";
import "./accounts.js";
import "./inbox.js";
import "./login.js";
import { boot } from "./session.js";

boot();
