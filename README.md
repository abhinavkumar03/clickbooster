# Click Booster Agency — Landing Page

Static HTML/CSS/vanilla JS site for Hostinger shared hosting. No Node.js, no build step.

```
index.html            main landing page
privacy-policy.html   privacy policy + terms (template: review before launch)
submit.php            lead endpoint (emails each enquiry)
css/style.css         brand tokens + components (variables at top)
css/responsive.css    breakpoints (mobile-first)
js/main.js            CONFIG, tracking, nav, FAQ, UTM capture
js/form.js            validation + submission
js/animations.js      scroll reveal
assets/               logo (png/webp), favicon, apple-touch-icon, og-image
```

## Local preview
Open `index.html` in a browser, or run `python3 -m http.server 8000` in this folder and visit http://localhost:8000.
The form will show an error locally because `submit.php` needs PHP (that is intentional: no fake success). To test locally: `php -S localhost:8000`.

## Configure (all in `js/main.js` → `CB_CONFIG`)
| Setting | What to do |
|---|---|
| `whatsappNumber` | Digits only with country code, e.g. `919876543210`. Until set, WhatsApp buttons scroll to the form. |
| `email`, `phone`, `social.*` | Fill to replace footer placeholders; empty social links stay hidden. |
| `metaPixelId`, `ga4Id`, `gtmId` | Paste your real IDs. Empty = that tool is not loaded. |
| `formEndpoint` | Default `submit.php`. Change to a form service URL if you prefer (must return JSON `{"success":true}` on success). |

## Form / lead setup (PENDING until you do this)
1. Open `submit.php`, set `TO_EMAIL` (where leads arrive) and `FROM_EMAIL` (a mailbox on your domain, e.g. `no-reply@yourdomain.com`).
2. Upload everything to `public_html`. Submit a test enquiry and confirm the email arrives (check spam once).
Until `TO_EMAIL` is set, the server returns an error and the site shows an error, never a success message.
Each lead includes `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`, the page URL and referrer.

## Hostinger MySQL database setup

1. In hPanel, open **Databases → Management**.
2. Create a database and a database user, then assign that user to the database.
3. Copy the database host, database name, username and password shown in hPanel.
4. Open phpMyAdmin for the database and run this SQL once:

```sql
CREATE TABLE leads (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  phone VARCHAR(20) NOT NULL,
  business VARCHAR(120) NOT NULL,
  service VARCHAR(60) NOT NULL,
  url VARCHAR(200) NOT NULL DEFAULT '',
  requirements TEXT NULL,
  form_type VARCHAR(10) NOT NULL DEFAULT 'unknown',
  utm_source VARCHAR(100) NOT NULL DEFAULT '',
  utm_medium VARCHAR(100) NOT NULL DEFAULT '',
  utm_campaign VARCHAR(150) NOT NULL DEFAULT '',
  utm_content VARCHAR(150) NOT NULL DEFAULT '',
  utm_term VARCHAR(150) NOT NULL DEFAULT '',
  page_url VARCHAR(300) NOT NULL DEFAULT '',
  referrer VARCHAR(300) NOT NULL DEFAULT '',
  submitted_at VARCHAR(40) NULL,
  ip_address VARCHAR(45) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

For an existing table, only run these columns if you need to store the corresponding attribution data:

```sql
ALTER TABLE leads
  ADD COLUMN form_type VARCHAR(10) NOT NULL DEFAULT 'unknown' AFTER requirements,
  ADD COLUMN fbclid VARCHAR(200) NULL,
  ADD COLUMN an VARCHAR(100) NULL,
  ADD COLUMN meta_source VARCHAR(10) NOT NULL DEFAULT '0',
  ADD COLUMN event_id VARCHAR(100) NULL;

ALTER TABLE leads
  ADD UNIQUE INDEX uq_leads_event_id (event_id);
```

`lead_event_id` is also supported as an alternate event-ID column name. Do not add these columns unless confirmed against the live Hostinger table structure. The PHP endpoint detects existing `form_type`, `fbclid`, `an`, `meta_source`, `event_id`, or `lead_event_id` columns and inserts into them when available.

5. Put the real values in `db-config.php`. Never put database credentials in `js/`, `index.html`, or GitHub.
6. Best practice: upload `db-config.php` one directory outside `public_html`. `submit.php` automatically checks both `public_html/db-config.php` and the parent directory. If you use the parent directory, do not create the public copy.
7. On shared Hostinger, the database host is normally `localhost`.
8. Submit a test lead and verify the new row under phpMyAdmin → your database → `leads`.

## Meta Pixel / GA4 / GTM
- **PageView** fires on load (Pixel). GA4 sends its own page_view.
- **ViewContent** fires once when the Services section is viewed.
- **Contact** fires on clicks of real WhatsApp, phone or email links.
- **Lead** fires only after the server confirms success, once per session (Meta also receives an `eventID` for deduplication with Conversions API).
- All events are pushed to `dataLayer` for GTM triggers (`view_content`, `contact`, `generate_lead`).
Verify with Meta Pixel Helper and GA4 DebugView. If your ads target users who must consent to tracking, add a consent banner before enabling IDs.

## Replace placeholders
- **Portfolio:** in `index.html`, section `#work`, replace each `.ph` block with `<img src="assets/your-image.webp" alt="..." width="800" height="500" loading="lazy">` and remove the "Placeholder" tag. Use only real projects.
- **Open Graph image:** `assets/og-image.jpg` is a logo card. For best sharing, change `og:image` in `index.html` to your full URL (`https://yourdomain.com/assets/og-image.jpg`).
- **Privacy/Terms:** fill the bracketed fields in `privacy-policy.html`.
- **Colours:** edit variables at the top of `css/style.css` (sampled from the logo).

## Deploy to Hostinger
1. hPanel → Websites → File Manager → `public_html`.
2. Upload the ZIP, extract it so `index.html` sits directly in `public_html`.
3. Edit `submit.php`, `db-config.php`, and `js/main.js` as above, enable the free SSL (HTTPS), and test the form on mobile.
4. Run PageSpeed Insights on the live URL.
