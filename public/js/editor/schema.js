// What the editor knows about the site's content: names, hints, defaults, ordering. Edit freely;
// when you add a field to js/data.js, give it a name/hint here (and a default if old saved content lacks it).

// ---- editor settings ----
export var DRAFT = "site-editor-draft"; // browser storage key for unsaved changes
// Short banner videos (front page only). Keep in step with LIMITS.video in server/config.js.
export var VIDEO = {
  maxMB: 25,
  types: ["video/mp4", "video/webm"],
  paths: [
    "hero.image",
    "hero.mobileImage",
    "hero.images.image",
    "hero.images.mobileImage",
  ], // the only fields that accept a video
};
export var IMAGE = { maxPx: 1600, quality: 0.85 }; // uploads are shrunk to this many pixels on the longest side
export var PREVIEW_DELAY_MS = 150; // wait this long after typing before the preview updates

export var SECTIONS = {
  brand: "Name, logo and icon",
  nav: "Menu",
  hero: "Banner",
  about: "About me",
  services: "Services",
  quote: "Quotes",
  portfolio: "Portfolio",
  contact: "Contact",
  ui: "Small texts",
  seo: "Search engines",
};
// One line about each section, on the start page and at the top of its screen.
export var ABOUT = {
  brand: "The site\u2019s name, logo, footer text and the icon in the browser tab.",
  nav: "The words in the menu at the top of every page.",
  hero: "The big photo or video at the top of the front page, with its text and button.",
  about: "The portrait and text under the banner.",
  services: "The cards on the front page that lead to the portfolio.",
  quote: "What customers say, at the bottom of the front page.",
  portfolio: "The projects, their pages, photos, cards and buttons.",
  contact: "Phone, e-mail, links and the contact form.",
  ui: "Words that screen readers read out, and the \u201cpage not found\u201d text.",
  seo: "Words used by Google and when someone shares a link to the site.",
};
// The menu at the left and the start page: [heading, sections].
export var NAV = [
  ["Front page", ["hero", "about", "services", "quote"]],
  ["Other pages", ["portfolio", "contact"]],
  ["The whole site", ["brand", "nav", "seo", "ui"]],
];
export var VIEW = {
  brand: "hjem",
  nav: "hjem",
  hero: "hjem",
  about: "hjem",
  services: "hjem",
  quote: "hjem",
  portfolio: "portefolje",
  contact: "kontakt",
};
export var LABELS = {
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
  mobileImage: "Mobile version",
  stillImage: "Still image (if a video can\u2019t play)",
  stillMobileImage: "Still image: mobile version",
  imageLight: "Light mode version",
  imageDark: "Dark mode version",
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
  externalUrl: "Link to another website",
  galleryStyle: "Photo style",
  cardPages: "What the cards\u2019 pages look like",
  photos: "Photos on the page",
  ownPhoto: "The card\u2019s own picture",
  link: "Website the button opens",
  pageImage: "Picture at the top of the page",
  visitLabel: "Button to a card\u2019s website",
  repoUrl: "GitHub repository",
  repoLabel: "Button to a card\u2019s GitHub repository",
  linkLabel: "Button text (under the content)",
  linkUrl: "Button link (under the content)",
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
  phoneLabel: "Word before the phone number",
  mailLabel: "Word before the e-mail address",
  photoOpen: "Photo (screen readers): open",
  viewerLabel: "Photo viewer (screen readers)",
  close: "Close button",
  prevPhoto: "Previous photo button",
  nextPhoto: "Next photo button",
  videoTitle: "Video (screen readers)",
  quotesPause: "Quotes: stop button",
  quotesPlay: "Quotes: start button",
  honeypotLabel: "Hidden spam-trap field",
  locale: "Language code",
  notFoundTitle: "Page not found: heading",
  notFoundText: "Page not found: text",
  contactIntro: "Contact page description starts with",
};
// Names for one exact spot; these win over the general names above.
export var PATH_LABELS = {
  nav: "Words in the menu",
  "hero.image": "Banner image 1 (front page)",
  "hero.mobileImage": "Banner image 1: mobile version",
  "services.items": "Services",
  "quote.items": "Quotes",
  "quote.interval": "Seconds between each move",
  "quote.items.text": "Quote",
  "quote.items.author": "Who said it",
  "services.items.image": "Card photo (front page and portfolio page)",
  "portfolio.items": "Projects",
  "portfolio.items.image": "Top photo of the project page",
  "portfolio.items.gallery": "Photos on the project page",
  "portfolio.items.gallery.visitLabel": "Website button: text",
  "portfolio.items.gallery.link": "Website button: address",
  "portfolio.items.gallery.repoUrl": "GitHub button: address",
  "portfolio.items.gallery.pageImage": "Big picture at the top of the page",
  // "@cards" = only when the project's photos are shown as cards
  "portfolio.items.gallery.image@cards": "Picture on the card",
  "portfolio.items.gallery.caption@cards": "Short text on the card",
  "portfolio.items.gallery.imageLight": "Picture on the card: light mode version",
  "portfolio.items.gallery.imageDark": "Picture on the card: dark mode version",
  "portfolio.items.linkLabel": "Button text",
  "portfolio.items.linkUrl": "Button address",
  "portfolio.visitLabel": "Button to a card\u2019s website (standard text)",
};
// Lists whose entries each open on a screen of their own, and what an entry is called.
export var FOLD = {
  "services.items": "Service",
  "quote.items": "Quote",
  "portfolio.items": "Project",
  "portfolio.items.gallery": "Photo",
};
// The tabs of a screen. note = a line at the top of the tab; view: "list" = the preview shows the page the
// card is on, instead of the entry's own page. Fields not named here end up in a last tab, "Other".
export var TABS = {
  brand: [
    { name: "Name and footer", fields: ["name", "tagline", "footer"] },
    { name: "Logo", fields: ["logoLight", "logoDark", "logoAlt"] },
    { name: "Browser tab icon", fields: ["faviconLight", "faviconDark"] },
  ],
  hero: [
    {
      name: "Photos and videos",
      fields: ["image", "mobileImage", "images", "interval"],
    },
    { name: "Text and button", fields: ["title", "text", "cta"] },
    {
      name: "If a video can\u2019t play",
      note: "Some phones refuse to play videos on their own. They show this photo instead.",
      fields: ["stillImage", "stillMobileImage"],
    },
  ],
  about: [
    { name: "Text and button", fields: ["title", "paragraphs", "cta"] },
    { name: "Photo", fields: ["image", "imageAlt"] },
  ],
  portfolio: [
    { name: "Projects", fields: ["items"] },
    { name: "Heading", fields: ["title", "intro"] },
    {
      name: "Standard texts",
      note: "Words used on all the project pages.",
      fields: [
        "visitLabel",
        "repoLabel",
        "backLabel",
        "backLabelHome",
        "notFound",
        "buttonLabel",
      ],
    },
  ],
  "portfolio.items": [
    {
      name: "Photos",
      cardsName: "Cards",
      fields: ["gallery", "galleryStyle", "cardPages"],
    },
    {
      name: "Text, top photo and videos",
      note: "What visitors see on this project\u2019s page, above the photos.",
      fields: ["body", "image", "videos", "slug"],
    },
    {
      name: "Button",
      note: "An extra button at the bottom of this project\u2019s page.",
      fields: ["linkLabel", "linkUrl"],
    },
    {
      name: "On the portfolio page",
      note: "The card visitors click to get to this project.",
      view: "list",
      fields: ["title", "text", "color", "externalUrl"],
    },
  ],
  // (only for the "Cards" photo style)
  "portfolio.items.gallery": [
    {
      name: "The card",
      note: "The small box visitors see on the project page, before they click it.",
      view: "list",
      fields: ["title", "caption", "image", "imageLight", "imageDark"],
    },
    {
      name: "The card\u2019s page",
      note: "The page that opens when a visitor clicks the card.",
      fields: ["pageImage", "body", "photos", "ownPhoto", "slug"],
    },
    {
      name: "Buttons",
      note: "The buttons at the bottom of the card\u2019s page.",
      fields: ["link", "visitLabel", "repoUrl"],
    },
  ],
  contact: [
    {
      name: "Contact details",
      fields: ["title", "phone", "email", "links", "phoneLabel", "mailLabel"],
    },
    { name: "Contact form", fields: ["form"] },
  ],
};
// Photo fields that only do something in the "Cards" photo style; hidden for the mosaic.
export var CARDS_ONLY = {
  title: 1,
  link: 1,
  imageLight: 1,
  imageDark: 1,
  pageImage: 1,
  photos: 1,
  ownPhoto: 1,
  visitLabel: 1,
  repoUrl: 1,
  body: 1,
  slug: 1,
};
export var HINTS = {
  faviconLight:
    "The little icon in the browser tab, used when the visitor\u2019s browser is in light mode. Square image, at least 256 px; a PNG with a transparent background works best. Trim away empty space around the logo so it stays readable at 16 px.",
  faviconDark:
    "Same, for browsers in dark mode (usually a light-coloured icon). If you only set one, it is used for both.",
  slug: "Short name used in the web address, e.g. webutvikling. Leave empty to create it from the title.",
  galleryStyle:
    "Mosaic: whole photos fitted together, caption on hover. Cards: every photo becomes a card with a title and text, and clicking it opens a page of its own with more about it.",
  "portfolio.items.gallery.title":
    "The heading on the card, and on its page.",
  "portfolio.items.gallery.link":
    "Optional. A full address starting with https://. Shows a button at the bottom of the card\u2019s page that opens it in a new tab.",
  "portfolio.items.gallery.pageImage":
    "Optional. Shown whole, as wide as the page, so a wide picture works best. Leave empty to use the picture from the card.",
  "portfolio.items.gallery.body":
    "The text on the card\u2019s page. Leave a blank line between paragraphs. If empty, the short text from the card is shown.",
  "portfolio.items.gallery.photos":
    "Shown under the text, in this order. Visitors can click a photo to see it larger.",
  "portfolio.items.gallery.photos.image": "", // (no hint: the list has one)
  "portfolio.items.gallery.photos.caption":
    "Optional. Shown when the visitor hovers over the photo, and under it in the full-size view.",
  ownPhoto:
    "Whether the picture from the card is also shown on the page, before the photos above.",
  cardPages:
    "What visitors see when they click a card. Applies to all the cards of this project.",
  "portfolio.items.gallery.slug":
    "Last part of the page\u2019s web address, e.g. my-project. Leave empty to create it from the title.",
  repoUrl:
    "Optional. The full address of this project\u2019s own repository, starting with https://. Shows a GitHub button at the bottom of the card\u2019s page. Leave empty for no button.",
  repoLabel:
    "The words on the GitHub button at the bottom of a card\u2019s own page.",
  visitLabel:
    "The words on the website button at the bottom of the cards\u2019 own pages. Each card can have its own text instead.",
  "portfolio.items.gallery.visitLabel":
    "Optional. The words on this page\u2019s website button. Leave empty for the standard text, shown in grey.",
  linkUrl:
    "Optional. A full address starting with https://. Shows a button under the videos and photos that opens this address in a new tab, e.g. your YouTube channel.",
  linkLabel: "Optional. The words on that button.",
  externalUrl:
    "Optional. A full address starting with https://. If filled in, the cards for this project open that site in a new tab instead of the project page, and the page, text, photos and videos below are not used.",
  body: "The text on this project\u2019s page. Leave a blank line between paragraphs.",
  videos: "Paste YouTube or Vimeo links.",
  gallery: "Photos shown on this project\u2019s page, in this order.",
  images:
    "Add more photos here and the banner fades between them (together with image 1).",
  interval: "How long each photo is shown, 2–60 seconds.",
  href: "Where the button goes, e.g. /kontakt (a page on this site) or https://example.com",
  image:
    "Optional. A photo used as the background of the box (the title is shown on top).",
  "hero.image":
    "The first photo or short video in the front-page banner. A video plays muted on a loop (MP4 or WebM, max 25 MB; about 10\u201315 seconds at 1080p works well).",
  "hero.images.image":
    "Another banner photo or short video. It fades in after the one before it.",
  "hero.mobileImage":
    "Optional. What phones (screens up to 720 px wide) show instead of banner image 1, e.g. a taller video. Leave empty to use the same file everywhere.",
  "hero.images.mobileImage":
    "Optional. What phones show instead of this banner photo or video. Leave empty to use the same file everywhere.",
  "hero.stillImage":
    "Optional. A photo shown when a visitor\u2019s phone or browser doesn\u2019t play the banner video, e.g. an iPhone in Low Power Mode. It is used for all the videos in the banner. A frame from the video works well.",
  "hero.stillMobileImage":
    "Optional. What phones show instead of the still image, e.g. a taller one that matches the mobile video. Leave empty to use the same photo everywhere.",
  "quote.interval":
    "The quotes move along on their own when there are more than fit: two show at a time, one on phones. 3\u201360 seconds.",
  "quote.items.text":
    "Without quotation marks; the site adds them. A quote with no text is not shown.",
  "quote.items.author":
    "Name, title and company, e.g. Kari Nordmann, designer i Firma AS. The site adds the dash.",
  "about.image": "The portrait shown next to the About text.",
  "portfolio.items.text":
    "Short line shown on this project\u2019s card in the portfolio list. It is not shown on the project\u2019s own page.",
  "portfolio.items.image":
    "Optional. The wide photo at the top of this project\u2019s own page. The project\u2019s card uses the photo of the service with the same title (under Services), and only this one if that has none.",
  "services.items.image":
    "Optional. Shown on the card on the front page, and on the matching card on the portfolio page.",
  "portfolio.items.gallery.image":
    "A photo on this project\u2019s page. Visitors can click it to see it larger. Uploads are shrunk to " +
    IMAGE.maxPx +
    " px on the longest side.",
  "portfolio.items.gallery.image@cards":
    "Often a logo or a screenshot. Shown whole, in a box.",
  "portfolio.items.gallery.caption@cards":
    "One or two lines under the title. The longer text goes in the tab \u201cThe card\u2019s page\u201d.",
  "portfolio.items.gallery.imageLight":
    "Optional. Shown instead of the image above when the site is in light mode, e.g. a dark version of a white logo.",
  "portfolio.items.gallery.imageDark":
    "Optional. Shown instead of the image above when the site is in dark mode, e.g. a light version of a black logo.",
  "portfolio.items.gallery.caption":
    "Optional. Shown when the visitor hovers over the photo, and under it in the full-size view.",
  color: "Colour of the box shown when there is no image",
  endpoint:
    "Leave empty: messages are saved here in the editor under Messages. Only fill in to use Formspree/Netlify instead.",
};
// What an untitled entry in a list is called ("Photo 3" instead of "Item 3").
export var ITEM_NAME = {
  "portfolio.items.gallery": "Photo",
  "portfolio.items.videos": "Video",
  "hero.images": "Photo",
  "portfolio.items.gallery.photos": "Photo",
};
export var COLORS = { "": "Blue", b: "Purple", c: "Green", d: "Orange" };
// Fields shown as a dropdown instead of a text box: field name -> { saved value: label }.
export var CHOICES = {
  color: COLORS,
  galleryStyle: { "": "Photo mosaic", cards: "Cards" },
  cardPages: {
    "": "Big picture, then text (e.g. websites)",
    photos: "Text, then several photos (e.g. photography, design)",
  },
  ownPhoto: { "": "Show it first", no: "Leave it out" },
};
export var TEMPLATES = {
  "portfolio.items.gallery": {
    image: "",
    imageLight: "",
    imageDark: "",
    title: "",
    caption: "",
    link: "",
    visitLabel: "",
    repoUrl: "",
    slug: "",
    pageImage: "",
    body: "",
    photos: [],
    ownPhoto: "",
  },
  "portfolio.items.gallery.photos": { image: "", caption: "" },
  "portfolio.items.videos": { url: "" },
  "hero.images": { image: "", mobileImage: "" },
  "services.items": { title: "", text: "", image: "", color: "" },
  "portfolio.items": {
    title: "",
    text: "",
    image: "",
    color: "",
    slug: "",
    externalUrl: "",
    body: "",
    galleryStyle: "",
    cardPages: "",
    gallery: [],
    videos: [],
    linkLabel: "",
    linkUrl: "",
  },
  "quote.items": { text: "", author: "" },
  "contact.links": { label: "", href: "" },
  "about.paragraphs": "",
};
// Fields the editor always offers, even if the saved content / data.js on the server predates them.
// (When you add a new field to data.js, add it here too.)
export var DEFAULTS = {
  brand: { faviconLight: "", faviconDark: "" },
  hero: {
    mobileImage: "",
    images: [],
    interval: "5",
    stillImage: "",
    stillMobileImage: "",
  },
  quote: { interval: "7" },
  portfolio: {
    backLabelHome: "\u2190 Hjem",
    backLabel: "\u2190 Portef\u00f8lje",
    notFound: "Fant ikke dette prosjektet.",
    visitLabel: "Bes\u00f8k nettsiden",
    repoLabel: "GitHub >",
  },
};
export var ITEM_DEFAULTS = {
  galleryStyle: "",
  cardPages: "",
  slug: "",
  externalUrl: "",
  body: "",
  gallery: [],
  videos: [],
  linkLabel: "",
  linkUrl: "",
}; // for every portfolio item
export var SERVICE_DEFAULTS = { image: "" }; // for every front-page service card
export var HIDE = {
  "portfolio.items.href": 1, // old field, no longer used
  "nav.id": 1, // ties a menu entry to its page; must never change
};

// Display order of fields inside a section (the database returns keys in its own order).
export var ORDER = {
  hero: [
    "title",
    "text",
    "image",
    "mobileImage",
    "images",
    "interval",
    "stillImage",
    "stillMobileImage",
    "cta",
  ],
  portfolio: [
    "title",
    "intro",
    "buttonLabel",
    "backLabel",
    "backLabelHome",
    "notFound",
    "visitLabel",
    "repoLabel",
    "items",
  ],
  "services.items": ["title", "text", "image", "color"],
  quote: ["items", "interval"],
  "quote.items": ["text", "author"],
  "portfolio.items.gallery": [
    "image",
    "imageLight",
    "imageDark",
    "title",
    "caption",
    "link",
  ],
  "portfolio.items": [
    "title",
    "text",
    "image",
    "color",
    "externalUrl",
    "slug",
    "body",
    "galleryStyle",
    "gallery",
    "videos",
    "linkLabel",
    "linkUrl",
  ],
};

export var FIXED = { nav: 1 };
export var LONG = { text: 1, intro: 1, emptyText: 1, body: 1 };
