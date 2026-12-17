You are implementing a finished landing page. The design, copy and behaviour are already final in `index.html` in this folder. Your job is to ship it exactly as it is, not to redesign or rewrite it.

## Source of truth

- `index.html` is the reference implementation: one self-contained page (inline CSS and JS, no framework, no build step).
- `assets/fonts/` holds the web fonts (Graphology 400/500/700, Montserrat Latin variable) and `assets/img/` holds the two official Innovation Gate logos.
- `TODO-IG.md` lists every value Innovation Gate still has to supply.

Read `index.html` in full before you change anything.

## What "to the letter" means

1. Do not change any Arabic or English copy. Not a word, not punctuation, not diacritics, not the order of sections. If you think a line has a mistake, leave it and report it at the end.
2. Do not change the visual design: colours (#1B3563, #C9A04D, #0D152A, #FFFFFF and the three derived tints #F4F6FA, #E4E9F2, #52648A), fonts, weights, sizes, spacing, radii, icons, or the RTL layout. Add no new colours, fonts, gradients, shadows, animations, emojis or images.
3. Keep the logo files untouched and in their positions (physically top-left in the header and footer, also in RTL). No recolouring, no white tile behind them.
4. Keep the page a single action: the lead form. No navigation menu and no external links other than WhatsApp and the privacy policy.
5. Every text in square brackets `[ ... ]` is a placeholder waiting for Innovation Gate. Keep each one exactly as written and visibly marked (class `ph`) unless the user gives you the real value in this session. Never invent a university name, duration, fee, date, number, testimonial or answer.
6. These words must never appear anywhere in visible text, meta tags or schema: معتمد، معترف به، معادلة، accredited, recognised. No exclamation marks in copy. No promise of a job, promotion or salary.
7. Do not add dependencies, a framework, a CSS library, analytics beyond the three placeholders, cookies banners, chat widgets or third-party fonts.

## Tasks

1. If the target is a plain static host, deploy this folder as is at the path `/ar/mba-saudi` and keep relative asset paths working.
2. If the target is an existing site or framework, port `index.html` into it without altering markup structure, inline styles, IDs (`lead-form`, `lead`, `f-name`, `f-phone`, `f-title`, `f-exp`, `f-consent`, `thanks`, `m-bar`, `hero-h1`, `err-*`) or the script's behaviour. The FAQ must stay as real HTML (`<details>`) in the page source, not injected by JavaScript.
3. Fill the `CONFIG` object at the bottom of `index.html` only with values the user gives you: `LEAD_ENDPOINT`, `WHATSAPP_NUMBER`, `PRIVACY_URL`. If a value is missing, leave it empty and list it in your final report.
4. Paste the Meta Pixel, Snap Pixel and GA4 base codes at the marked comments in `<head>` only when the user supplies the IDs. Do not change `trackLead()`: the Lead event must fire once, after a successful submit, never on button click.
5. Replace the two `data-picture-slot` blocks with `<img>` only when the user supplies photos. Use these alt texts exactly: hero «قيادي سعودي يراجع خطة عمل مع فريقه في مكتب بالرياض», benefits «مديرة سعودية تحضر محاضرة أونلاين من مكتبها». Keep the same box size, radius and the `d-only` class on the hero image, add `width`/`height`, `loading="lazy"` on the second image, and `object-fit: cover`.
6. Add the canonical URL, `og:url` and `og:image` once the domain is known.
7. Extend the FAQ JSON-LD only with questions whose answers are final. Never include a question whose answer still contains `[`.
8. If the testimonials section («من قياديين سبقوك») still has placeholders at launch, remove that whole section. Do not write testimonials.

## Behaviour that must keep working

- Form: four fields plus the required consent checkbox; Arabic error messages under each field; focus moves to the first invalid field.
- Phone: accepts `5XXXXXXXX`, `05XXXXXXXX`, `9665XXXXXXXX`, `+9665XXXXXXXX`, `009665XXXXXXXX`, Arabic-Indic digits, spaces and dashes; rejects everything else; stored as `+9665XXXXXXXX`.
- Success: the form is replaced by the thank-you state and the mobile sticky button disappears.
- UTM parameters from the URL are saved in the hidden fields and sent with the lead. No customer data is ever placed in a URL.
- Mobile (up to 760px): sticky bottom button «احجز استشارتك المجانية» that scrolls to the form; hero photo hidden; no horizontal scroll.
- Desktop: the form is visible without scrolling at 1280x800.
- Headline A/B: `?h=b` and `?h=c` switch the H1 to the two alternates; no parameter shows the main headline.

## Hard stop

Do not publish, deploy to production or make the page indexable while the answer to «هل الشهادة تُعادَل في السعودية؟» is still a placeholder. Until then deploy only to a private preview and add `<meta name="robots" content="noindex">`. Tell the user this is the reason.

## Verify before you report

1. Open the page at 390px and 1280px wide: no horizontal scroll, no overlapping or cut-off text, Arabic renders in Graphology and Latin in Montserrat.
2. Submit the empty form: five error messages appear. Submit valid data with `0551234567`: the thank-you state appears.
3. Search the built output for the five forbidden words and for `!` in visible copy: zero results.
4. Diff the visible text of your output against `index.html`: no differences other than placeholders the user explicitly filled.
5. Lighthouse mobile: report the scores; do not trade design or copy for a higher score.

## Final report

List: what you deployed and where; every placeholder and `CONFIG` value still empty; anything in the copy you believe is an error (unchanged); checks you could not run.
