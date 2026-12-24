# Yona's Writer

The writing interface lives at the blog's `/admin/` URL, with `/edit/` as an alias. Astro builds the shared editor into the GitHub Pages site.
Cloudflare Workers handles GitHub login, private D1 storage, and repository publication. A separate authoring website is not needed. The Worker still
serves a compatible standalone editor for older links.

## Provisioned resources

- Cloudflare account: see `account_id` in [wrangler.jsonc](wrangler.jsonc).
- Worker: `nefertt-writer`.
- D1 database: `nefertt-writer` (`7106355a-00d4-492d-8b33-c5a7c919ab83`).
- GitHub repository and publication branch: `yonayonay/yonayonay.github.io`, `main`.
- Allowed GitHub user ID: `170924802`. Authorization uses this immutable ID rather than the account name.
- [Manage the GitHub OAuth app](https://github.com/settings/applications/3918864).

## GitHub login setup

To rename the app shown during sign-in, edit **Application name** in the existing GitHub OAuth app. Keep the client ID, secret and callback URL unchanged.

### New installations

1. Deploy the Worker to get its HTTPS address.
2. Register a GitHub OAuth App at <https://github.com/settings/applications/new>:
   - Set **Application name** to `Yona's Writer`.
   - Set **Homepage URL** to the Worker HTTPS address.
   - Set **Authorization callback URL** to `<worker-address>/auth/callback`.
3. Set the app's Client ID in `vars.GITHUB_CLIENT_ID` in `wrangler.jsonc`.
4. Store the Client Secret using `wrangler secret put GITHUB_CLIENT_SECRET` from this directory. Do not put it in source, chat, or public environment variables.
5. Generate a random secret of at least 32 characters and store it with `wrangler secret put SESSION_SECRET`.
6. Deploy again. The app refuses login until all required configuration is present.

The app requests the GitHub `public_repo` scope so the owner can publish to this public repository. GitHub OAuth grants that scope across the owner's public repositories; this server only calls the configured repository. Only the configured owner's ID can obtain a session.

## Development and verification

The npm packages are `yonayonay-astro-site` in `astro/` and `yonayonay-writer` in `writer/`. The Worker and D1 database both keep the name `nefertt-writer`.

Run these commands from the repository root.

```sh
npm run writer:setup
npm run writer:check
npm run writer:test
npm run writer:build
```

For local development, copy `.dev.vars.example` to `.dev.vars` in this directory, fill in the two secrets, and use a separate GitHub OAuth App with `http://localhost:8787/auth/callback` as its callback. Set its Client ID locally without committing credentials. Initialize local storage with `npm --prefix writer run db:local`, then run `npm run writer:dev`. Local storage is separate from production.

Tests use the real Workers runtime and D1 SQLite implementation with simulated GitHub responses. They do not create public posts or send credentials to GitHub.

## Deploying updates

Run `npx wrangler auth list` from `writer/` to check the active profile against the account in `wrangler.jsonc`.
If needed, re-authenticate with `npx wrangler auth create <profile>` and select it with `npx wrangler auth activate <profile>`,
using the existing local profile name in both commands.

To deploy manually from the repository root, run the following commands.

```sh
cd writer
npm run db:remote
npm run deploy
```

The editor at `/admin/` uses the default Worker URL in [admin.astro](../astro/src/pages/admin.astro).
To override it, set the repository Actions variable `PUBLIC_WRITER_URL`. The deployment workflow passes it to Astro.
The Worker allows API requests only from its own origin and the origin configured in `SITE_URL`.
Never put the GitHub Client Secret or the session secret in a `PUBLIC_` variable.

## Saving and publication

- Draft documents and images stay in D1, and every data endpoint requires a valid owner session. Drafts never enter the public repository.
- The server stores opaque session identifiers as hashes. The GitHub access token is encrypted at rest; it is never returned to browser JavaScript. Cookies are HttpOnly, Secure on HTTPS, and SameSite=Lax. Mutations require a same-origin request and a session CSRF token. API and HTML responses are not cached.
- For the blog's editor, OAuth returns to a fixed `/admin/` URL with an opaque session ID in the fragment and a client nonce. The browser validates
  the nonce, removes the fragment, and stores the opaque session in sessionStorage. API requests send it as a bearer token and omit cross-site
  cookies. A first-party navigation to the Worker restores the tab session using its HttpOnly cookie. Browser local storage holds only a flag that
  prompts this navigation. New sessions last up to 30 days, bounded by the GitHub token lifetime. A strict Content Security Policy is used on the
  editor, with no analytics or ads.
- Draft versions use optimistic concurrency. A stale edit is rejected instead of overwriting another device's work. If there is a conflict, download the local text before reopening the latest draft.
- Markdown previews are sanitized. Raw HTML scripts and event handlers cannot execute. The preview shares the site's CSS, but it is not a full Astro build: legacy template syntax and custom Markdown processing may render differently.
- Images accept PNG, JPEG, GIF, or WebP up to 5 MiB each, with up to 20 private attachments per working copy. Images share D1 storage; large image libraries should move to object storage. Downloading a draft exports text only; images remain in its private working copy.
- Publication validates required fields, image references, and source revisions; formats Markdown with the repository's matching Prettier version; creates one Git commit containing the post and only its referenced images; and advances `main` without force. Removed or unused attachments stay private.
- Existing posts retain their filename and unrelated front matter. Category changes write `category_override` and `legacy_categories` metadata;
  Astro lists the post in its new category and keeps its previous category URLs available with the new canonical URL. Changing the date or slug, or
  editing a redirect/external-link post, requires direct repository editing.
- The publication button reports the repository commit and links to deployment status. The site becomes live only after the existing GitHub Actions checks and deployment succeed. Other invalid posts or formatting failures can still block deployment.
- Publication keeps a private working copy tied to the new source revision. GitHub and D1 are separate systems: if GitHub succeeds but the subsequent D1 write fails, inspect the repository before retrying. Publication never force-overwrites a changed repository.

Secrets, local database state, generated UI bundles, and test bundles are ignored by Git.
`worker-configuration.d.ts` is also generated and ignored; `npm run writer:check` regenerates it before checking Worker types.

The **초안** list contains new private drafts. Opening a blank editor creates no row until a change is saved or an attachment is added. **발행 취소** lists repository entries marked as drafts, including those that were never public. **원본 확인** appears when a working copy points to a missing file. Check for moved paths and preserve the local edits before reconnecting it.

Unsaved document text is kept in session storage in the current tab until a successful save, explicit discard, or logout. Sign in again in that tab to recover work. If the stored revision differs from D1, download the recovery copy before reopening the server version. Attachments remain in D1.

The editor tracks the latest deployment in this tab by commit. It checks GitHub Actions and the live Pages revision, and only offers a retry for failed jobs. The server checks the current branch head again before retrying.

Publishing moves the entry to **발행됨**. Saved edits to a published document appear there with **미발행 변경 있음** until the changes are published or reverted.

Use **초안 휴지통으로** or **수정본 휴지통으로** to move a private working copy to **휴지통**. Its **복원** button restores the document and private attachments. A restored revision appears alongside its published original in **발행됨**.
Trash requires migration `0002_draft_trash.sql` before deploying the updated Worker. Deletion/restoration require the current revision and CSRF, and are blocked during publication.

## Post editor

Blog summaries and tags are optional. The post slug doubles as the translation key. When the other language already has a unique post with that slug, the editor can link to its legacy key without rewriting the original.

### Publishing linked translations

For linked Korean and English posts, **발행하기** shows the saved translation title, status and save time. **두 글 발행하기** publishes both versions together, including a saved revision or a previously withdrawn translation. Review both titles before confirming. A public translation without edits keeps its existing text. A changed version, scheduled translation, ambiguous link or incomplete draft blocks the pair. A single commit updates the public site after deployment.

**두 글 발행 취소** uses the translation link in the public repository and lists both published titles. It hides both public versions together and retains each private copy and its attachments. A draft that has never been public stays private. **다시 발행** lets you confirm both saved versions together.

### Pinned translations

Publishing a change to **공지** updates both published languages with the same translation key in one commit. The pair occupies one of the five slots. New translations inherit the existing notice setting unless you choose otherwise. When both saved versions are confirmed, the notice setting in the initiating editor applies to the pair.

### Scheduling blog posts

In **발행하기**, enable **예약 발행**, choose a future time in the displayed device time zone and press **예약하기**. The post date stays separate. The entry remains in its current list with a schedule badge. Use **예약 취소** before editing or changing the time. Once the Worker claims the job, cancellation is unavailable.

When Korean and English drafts share a translation key (the same post slug for new posts), either language can start a joint schedule. Review the second title, status and saved time before pressing **두 글 예약하기**. This includes a linked unpublished post or saved revision. A public translation with no changes stays live. Both scheduled versions are locked. **두 글 예약 취소** from either language releases both. A single commit publishes both languages with the initiating post’s notice setting. A validation error blocks both.

Apply migrations through `0005_translation_schedule.sql` before deploying the Worker. Existing single schedules remain single until cancelled and booked again. The minute trigger processes up to three due jobs in order. GitHub Actions and Pages deployment follow the commit. A failed job leaves the working copy available and displays an error. Check the repository before retrying an interrupted write.

Each job holds an encrypted copy of the GitHub authorization bound to the repository, owner, draft version, content and due time. Logging out leaves that job active. Cancellation, completion or failure clears its credential. Revoking GitHub access or rotating the session secret invalidates pending authorizations. Content backups exclude jobs and credentials. After restoring a backup, review the drafts and schedule them again.

### Translation and editing

After publishing the original, **다른 언어 버전 추가** creates a separate translation draft with the original body, image positions, and cover references intact.
Translate the title, summary, body, tags, and image captions before publishing. Shared public images need no additional upload; unpublished attachments must
be published in the original first. Existing translation drafts are left untouched.

The visual editor supports headings, fonts, sizes, line spacing, bold, italic, underline, strikethrough, colors, highlighting, alignment, lists, quotes, code, links, images, and tables. Images can also be pasted or dropped into the body. Table controls add or remove rows and columns, toggle header rows, and merge or split cells. Undo history is isolated to the open post.

Source editing and sanitized preview remain available. Opening a post or saving metadata preserves its original Markdown; editing the visual body produces Markdown with HTML for formatting that Markdown cannot express. Posts containing custom embeds, templates, or unsupported syntax open in source mode to preserve their content. Private image URLs remain private until publication, including images inside HTML tables.

## Site management

`/admin/` includes Posts, Bookshelf, Projects, About/Profile, Categories, and Favorites. Books and projects reuse the private drafts, rich text editor, image attachments,
optimistic concurrency, and publication workflow. Each content section has its own draft and existing-item lists.

Bookshelf edits the publication date, cover, and a freeform review body. Author and category inputs have been removed; older book metadata is preserved when saving. Projects edits
the description, image, status, period, role, ordering, stack, and a freeform body. Optional project details are collapsed by default. Tasks, lessons,
links, headings, images, and tables can be placed anywhere in the body using the same editor as blog posts. Legacy highlights, lessons, and links
are moved into editable body lists when a project or old private draft is opened; publishing removes those separate metadata fields. Older public
content remains visible in the body without preset section headings. Cover attachments stay private until publication.
Book reviews allow a custom publication date. Leaving it blank records the first publication date automatically; later edits retain it unless explicitly changed and update `last_updated`. Translated reviews start without a publication date.
The cover thumbnail is visible while writing. Attachment uploads immediately save their reference; the cover reaches the public site after publication.
Book covers appear centered at the same width in the Preview tab and the public reader. PNG, JPG, WebP and GIF uploads support up to 5 MiB per file.
Apply migration `0003_media_chunks.sql` before deploying the larger-upload support. Images retain their original bytes; files exceeding 1 MiB are stored
in multiple rows to respect D1's 2 MB per-row limit. Existing attachments remain readable without conversion.
Older book working copies can retain their edits when the repository changed only by adding the initial publication date. Any other remote change still requires conflict resolution.
New books are written to `_books/<lang>/<slug>.md`, and new projects to `_projects/<lang>/<slug>.md`. Existing filenames and unrelated metadata are preserved,
including Unicode book filenames and numeric legacy fields. Books and projects do not require blog dates, tags, or blog categories, and are excluded
from the blog category-usage checks. No D1 migration is needed because the content kind is stored in the draft JSON; old drafts default to blog posts.

About/Profile opens `_pages/about.md` for English or `_pages/ko/about.md` for Korean as separate private working copies. It edits the profile name, location, short bio, photo,
search description, and introduction body. Subtitle and additional profile-info inputs and displays have been removed; legacy values remain preserved during edits.
Photos use the same private attachment workflow and publish atomically with the page. The
homepage and owner byline use the saved profile. Other page settings (latest posts, weather/exchange configuration, layout and permalink) are retained.
Only these two About paths are editable; other `_pages/` files and new About pages are rejected. No database migration is required.

Deploy both the Worker backend and the Astro site to enable the new admin sections in production. Building only the editor does not update the API.

Category names and ordering are independent of their stable URL slugs. Each parent and child has separate English and Korean names; the public site and post editor use the selected language.
Post writing selects a parent group and then a child category. Only configured child paths can be published; parent groups are aggregate views.
Legacy parent-only or removed assignments remain visible as disabled choices until explicitly reclassified. Usage counts do not add parent groups back as writable categories.
Public menus show configured empty categories with a zero count and no link until a post is published. Empty category routes stay out of the sitemap.
Add parents or children, rename display names, reorder entries, or remove an
unused category. Categories referenced by published blog posts or private blog drafts cannot be removed until those posts are reassigned.

Favorites supports group and link names, URLs, optional notes, ordering, addition, and removal. Groups and links appear on `/resources/` and `/ko/resources/`; empty groups are retained in admin but hidden on Resources. The initial migration preserves every link from `_pages/about.md`.

“블로그 소개” manages independent English (`blogDescription`) and Korean (`blogDescriptionKo`) text for the homepage and blog headers.
Each field accepts up to 500 characters. Existing text is retained on migration, and older editor tabs cannot overwrite these values by omitting them when saving other settings.
About/Profile uses its separate introduction and profile fields.
“사이트 설정”, “유용한 자료”, and “개인정보 안내” manage branding, contacts, default sharing images, homepage count, weather/currency settings, and localized Privacy bodies.
Privacy body edits update the modification date; other setting edits retain it. Clearing a contact hides its public link.
Profile photo shape is editable in About/Profile. See [admin controls](../docs/admin-controls.md) for the exact admin/code boundary.

All settings sections share a working copy. “저장하고 반영” commits `_data/site-settings.json` to the configured repository and starts the existing site deployment. Settings are explicit-save, while post drafts continue to autosave. Export unsaved settings before reloading after a conflict. Authentication, owner checks, CSRF, bounded requests, and non-forced Git ref updates apply to settings as well as posts. The API uses batched GraphQL reads pinned to the repository head to check category usage.

## Attachment cleanup and unpublishing

Open **첨부 이미지 관리** to save pending changes, view attachment usage and size, and delete unused private images.
Used body/cover/profile images, stale revisions, and publication locks prevent deletion. All D1 chunks are deleted together; public repository images remain.
The operation is permanent, and the reclaimed attachment slot can be reused. No additional D1 migration is needed.

For published posts, books and projects, **발행 취소** marks the published repository version as a draft without publishing unfinished working-copy edits.
The site removes its listing, detail routes, search/RSS/sitemap entries after deployment. The private working copy keeps its edits and the new source revision;
**다시 발행** restores the same URL. About pages cannot be unpublished. Already-public Git history, source files and images remain public.

`npm run verify` from the root runs the full local/CI gate. GitHub Actions deploys changed Worker code and applies migrations before deploying the verified site.
Configure the `CLOUDFLARE_API_TOKEN` repository secret with access to this Worker's Cloudflare account and D1 database. Worker runtime secrets remain managed in Cloudflare.
A missing deployment token or a failed Worker deployment blocks the dependent site deployment. A content-only publication does not redeploy the API.

For private snapshots, isolated restore drills, and browser/accessibility verification, see [the recovery guide](../docs/writer-recovery.md).
