# Not By Bread Alone Catering Co.

A responsive catering website built with HTML, local CSS, vanilla JavaScript, and a PHP inquiry handler. No package installation or build step is needed to run the site. Playfair Display and Montserrat are served locally from `assets/fonts/`, with system fonts as a fallback and their OFL licenses included.

## Editing

- `index.html`: content, sections, event cards, menu, and inquiry form.
- `assets/css/styles.css`: olive and ivory palette, typography, spacing, local layout utilities, and responsive behavior.
- `assets/js/script.js`: mobile navigation, event selection, validation, and inquiry submission.
- `send-inquiry.php`: server validation, spam protection, and email delivery.

## Design and inquiry flow

The page guides visitors through occasions, service options, menu selections, original event photos and videos, tastings, the planning process, the company story, FAQs, and the inquiry form. Event cards select the matching event type in the form. Mobile visitors have persistent menu and quote links. Menu ideas, dietary needs, and budget are optional in both client and server validation; the preferred service defaults to “Not sure yet.”

The visual system uses Playfair Display headings, Montserrat body text, warm ivory, and deep olive. Local layout utilities replace the previous Bootstrap alpha CDN dependency. Navigation and accordions work without third-party JavaScript.

## Preview and validation

Use VS Code Live Server to preview the design. The PHP handler needs PHP 7.4+ with mail configured; Live Server cannot send inquiries.

Run `node --check assets/js/script.js` for JavaScript syntax validation. On Windows with Google Chrome installed, `node docs/redesign/check-browser.cjs` checks seven viewport sizes, navigation, menu expansion, event selection, form validation, and mocked submission success/failure. Screenshots and results are saved under `docs/redesign/evidence/`. The script binds a temporary local server and stops it after the checks.

Run `node docs/redesign/lighthouse.cjs after` for mobile and desktop Lighthouse reports. Audit-only dependencies are in `docs/redesign/tools/`; the script uses its Node 22 runtime when the system Node is too old. Reports are saved under `docs/redesign/evidence/lighthouse/`. The temporary audit server mirrors Apache compression, caching, and relevant response headers. Live hosting, HTTPS, and PHP mail still require validation on the deployment host.

CSS and JavaScript use versioned URLs and a one-year Apache cache lifetime. Change the `v=` values in `index.html` whenever deploying changes to those files. Original images are retained; responsive variants reduce downloads on smaller screens. Section navigation is covered by browser checks.

## Original event media

The November 13 media update replaces the template hero and menu photography with supplied food photos, adds a photo gallery, and includes two optional event videos. Responsive WebP exports and H.264 MP4 previews are in `assets/media/`. Photos below the hero use lazy loading and reserved image dimensions. The shared video dialog has no media source until a visitor selects a clip; closing it stops playback and removes the source. Both clips are silent visual previews, labeled as such, with scene descriptions and native controls. The original MOV audio and phone metadata are omitted from web exports.

Original files in Downloads remain unchanged. `docs/media/prepare.cjs` creates the web exports with local FFmpeg and a native canvas encoder. `docs/media/evidence/exports.json` records crop coordinates, output sizes, and filenames. The tilted `image001.jpg` is prepared as an alternative but is not displayed on the homepage. See `docs/media/MEDIA-REVIEW.md` for selection notes and final measurements. The browser checks also verify that videos do not download before selection, decode at the correct dimensions, and stop when closed.

## Publishing on the existing PHP host

Upload `index.html`, `.htaccess`, `send-inquiry.php`, and `assets/` to the host's public directory. Development documentation and browser evidence do not need to be uploaded.

Before launch:

1. Set `NBBA_FORM_FROM_EMAIL` to a sender address on the final domain and confirm the host supports PHP mail.
2. Send a real inquiry and confirm delivery to `nbbacatering@gmail.com`.
3. Add the final domain as a canonical URL after it is selected.

The handler retains same-origin protection, payload limits, server validation, a honeypot, safe reply-to handling, and a session cooldown. Browser submission checks use mocked responses and do not send real email.
