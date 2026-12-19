# Lindland Media

My site, lindlandmedia.no. One small Node server, one Postgres database, and an editor at `/admin`, so I can change text and images without touching code.

The site is a single-page app with real addresses (`/`, `/portefolje`, `/portefolje/foto`, `/kontakt`). Content and uploaded images live in the database, so a change goes live the moment I press **Save & publish**.

```
server.js          Express server: API, login, image storage, page routes, sitemap
public/            The site (index.html, css/, js/app.js) and the editor (admin.html)
public/js/data.js  Starting content. Seeds the database once, and is the offline fallback.
public/fonts/      Roboto and Lora, self-hosted
```

## Editing the site

1. Go to `/admin` and log in.
2. Open a section, change the text, and use **Upload** (or **Library**) on any image field.
3. Press **Save & publish**.

**Media library** in the top bar uploads several images at once and deletes old ones.

## Accounts

- The main login is an empty username (or `admin`) plus `ADMIN_PASSWORD`. It always works and can't be deleted.
- **Users** (owners only) makes accounts for other people. An **Editor** can change content and upload images. An **Owner** can also manage accounts. There is no public sign-up.
- Passwords are stored as salted scrypt hashes, 10 characters minimum. Changing or resetting a password logs that person out everywhere. Deleting an account logs them out immediately.
- Everyone can change their own password under **My password**.

## The contact form

Messages go into the database and show up in the editor under **Messages**, with a count of unread ones. Each message has Reply (opens my mail program), Mark read/unread and Delete.

I did this on purpose. No email service means one less thing to set up, pay for or lose, and Render's free web services block outgoing mail ports anyway.

Spam protection:

- a hidden trap field that only bots fill in
- a signed token that proves the form was open for at least 3 seconds
- 5 messages per hour per visitor, 40 per day in total
- at most 2 links per message
- same-site requests only

Messages are shown as plain text, never as HTML. They contain names and email addresses, so I delete them when I'm done with them.

## Where it lives

- Code: GitHub, `Panzerkula/lindland-media`
- Hosting: a Render web service called `lindland-media` (Frankfurt, Node)
- Database: the existing Postgres `App2_Project_v3_db`, shared with the game tracker. My tables all start with `site_`, so nothing collides.

To publish a change: commit and push to `main`. Render redeploys by itself.

### Environment variables (Render → service → Environment)

| Name             | Value                                                |
| ---------------- | ---------------------------------------------------- |
| `DATABASE_URL`   | the **Internal** Database URL from the Postgres page |
| `ADMIN_PASSWORD` | a long password only I know                          |
| `SITE_URL`       | `https://www.lindlandmedia.no`                       |
| `SESSION_SECRET` | optional, any long random string                     |

These stay in Render and in a local `.env`. Never in the repo, never in chat. The repo is public.

On the first start the server creates four tables (`site_content`, `site_media`, `site_users`, `site_messages`) and fills `site_content` from `data.js`. Other tables in the database are not touched.

## Domain and DNS

The domain, DNS and email are all at Pro ISP. The old WordPress hosting is a separate product there.

What I changed in Pro ISP's DNS screen:

- `lindlandmedia.no` is an **A** record to `216.24.57.1` (Render's address; if it ever stops working, check the Custom Domains page in Render for the current one)
- `www` is a **CNAME** to `lindland-media.onrender.com`

What I left alone: the three MX records and the SPF and DKIM records (that's my email), `_acme-challenge`, and the `app` CNAME (the game tracker).

Render sends `lindlandmedia.no` to `www.lindlandmedia.no`, so `www` is the real address. That's why `SITE_URL` has the `www`.

Things I learned the hard way:

- My Render workspace includes **2** custom domains. One is `app.lindlandmedia.no`. The root and `www` together use the other.
- The HTTPS certificate takes a while after a domain switch. Mine took a few hours of flipping between Pending and Error. DNS was already correct, so the answer was to wait.
- On Pro ISP's **Subscriptions** page, the domain registration is listed next to the web hosting. Cancelling the wrong one would take the domain, email and DNS with it. Never touch it.
- The old WordPress site's images are in a zip on my computer. The old hosting package stays until I'm sure everything has moved.

## Search engines and link previews

Every address gets its own title, description and preview picture from the server, so Google and link previews (LinkedIn, Facebook, iMessage) show the right text. `/sitemap.xml` and `/robots.txt` are generated. Old `#` addresses redirect to the new paths.

## Good to know

- A service on Render's Free instance type sleeps when idle and takes a while to wake up. Check the instance type of both services.
- Free Postgres databases can expire. Back up with `pg_dump` if the content matters.
- Images are resized in the browser (max 1600 px) and limited to 6 MB. JPEG, PNG, WebP and GIF.
- Login is a signed cookie valid for 7 days. After 10 wrong passwords in 15 minutes, that IP is blocked for a while.
- If the server is down, the public site falls back to `public/js/data.js`.
- Opening `admin.html` straight from disk still works in offline mode: images are embedded and I download a new `data.js`.

## Run locally

```
npm install
DATABASE_URL=postgres://user:pass@localhost/dbname DATABASE_SSL=false ADMIN_PASSWORD=test npm start
```

Then open http://localhost:3000 and http://localhost:3000/admin.

## Changing the look or adding a page

Colours are CSS variables at the top of `public/css/style.css`.

For a new page: add it to `nav` in `data.js`, add a function to `views` in `public/js/app.js`, and (optionally) name it in `SECTIONS` and `VIEW` in `public/js/admin.js`.
