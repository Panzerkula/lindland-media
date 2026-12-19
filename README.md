# Lindland Media – site with built-in editor

A single-page site (real addresses like `/portefolje/foto`, no page reloads) served by a tiny Node server. Content and uploaded images live in Postgres,
so edits go live the moment you press **Save & publish** — no file swapping.

```
server.js          Express server: API, login, image storage, serves /public
public/            The website (index.html, css/, js/app.js) + the editor (admin.html)
public/js/data.js  Starting content. Used once to seed the database, and as an offline fallback.
```

## Using the editor
1. Go to `https://YOUR-SITE/admin` and log in with the admin password.
2. Open a section, edit text, and use **Upload** (or **Library**) on any Image field.
3. Press **Save & publish**. The live site updates immediately.
`Media library` (top bar) lets you upload several images at once and delete old ones.

## Accounts
- The main login (empty username or `admin`, plus `ADMIN_PASSWORD`) always works and can't be deleted.
- In the editor, **Users** (owners only) creates accounts for other people. **Editor** = can change content and upload
  images. **Owner** = can also manage accounts. There is no public sign-up; only owners create accounts.
- Passwords are stored as salted scrypt hashes (min. 10 characters). Changing or resetting a password logs that
  person out everywhere; deleting an account logs them out immediately. Everyone can change their own password
  under **My password**.

## Contact form (inbox)
Messages from the contact page are saved in the database and show up in the editor under **Messages** (the button
shows how many are unread). Each message has Reply (opens your mail program), Mark read/unread and Delete.
Nothing external is involved, so there is no e-mail service to set up, and it works on Render's free plan.
Spam protection: hidden trap field, signed "form was open >= 3 s" token, max 5 messages/hour per visitor and 40/day
in total, max 2 links per message, same-site only. Messages are shown as plain text, never as HTML.
Messages contain personal data (name, e-mail): delete them when you no longer need them.

## Deploy on Render (using your existing Postgres)
1. Put this folder in a GitHub repository (Render deploys from Git).
2. Render dashboard → **New → Web Service** → pick the repo.
   - Runtime: **Node**   Build command: `npm install`   Start command: `npm start`
   - Region: the **same region as your Postgres** (needed for the internal URL).
3. Add environment variables:
   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the **Internal Database URL** from your Postgres page |
   | `ADMIN_PASSWORD` | a long password only you know |
   | `SESSION_SECRET` | (optional) any long random string |
4. Deploy. On first start the server creates two tables (`site_content`, `site_media`) and fills
   them from `public/js/data.js`. Existing tables in that database are not touched.
5. Custom domain: Web Service → **Settings → Custom Domains** → add `lindlandmedia.no` and follow
   the DNS instructions. HTTPS is automatic.

## Addresses, search engines and link previews
- Pages have real addresses: `/`, `/portefolje`, `/portefolje/<name>`, `/kontakt`. Old `#`-addresses are redirected.
- For each address the server adds its own title, description and preview picture, so Google and link
  previews (LinkedIn, Facebook, iMessage) show the right text. `/sitemap.xml` and `/robots.txt` are generated.
- Optional env variable `SITE_URL` (e.g. `https://lindlandmedia.no`): the address used in canonical links,
  previews and the sitemap. Set it once the domain points at the site; otherwise the address of the request is used.

## Good to know
- Free Render web services sleep when idle (first visit after a pause can take ~30 s), and free
  Postgres databases may expire — check your plan, and back up (`pg_dump`) if it matters.
- Images are resized in the browser (max 1600 px) and limited to 6 MB. Allowed: JPEG, PNG, WebP, GIF.
- Login is a signed cookie valid for 7 days; 10 wrong passwords per 15 minutes per IP are blocked.
- If the server is unreachable, the public site falls back to `public/js/data.js`.
- Opening `admin.html` straight from disk (no server) still works in offline mode: images are embedded and
  you download a new `data.js`.

## Run locally
```
npm install
DATABASE_URL=postgres://user:pass@localhost/dbname DATABASE_SSL=false ADMIN_PASSWORD=test npm start
```
Then open http://localhost:3000 and http://localhost:3000/admin.

## Changing the look / adding pages (developers)
Colours: CSS variables at the top of `public/css/style.css`.
New page: add it to `nav` in `data.js`, add a function to `views` in `public/js/app.js`, and (optionally)
name it in `SECTIONS`/`VIEW` in `public/js/admin.js`.
