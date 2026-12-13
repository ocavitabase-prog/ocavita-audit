# ocavita-audit

Zero-dependency Node.js CLI to benchmark any public website for server TTFB, HTML payload weight, WebP/AVIF image coverage, Schema.org JSON-LD AI-search readiness, direct booking/WhatsApp links, and email MX hygiene.

## Quick Run (Zero Install)

```bash
npx github:ocavitabase-prog/ocavita-audit https://example.com
npx github:ocavitabase-prog/ocavita-audit https://example.com --json
```

## What It Checks

- **Server Speed (TTFB):** Flags mobile cellular drop-off thresholds (`>1000 ms` warning, `>2000 ms` critical).
- **Page Payload & Scripts:** Measures HTML KB and inline/external script stack.
- **Image Modernization:** Counts WebP/AVIF coverage across raster `<img>` tags.
- **Google & AI-Search Readiness:** Checks `<meta name="description">` and `application/ld+json` Schema.org markup.
- **Conversion Shortcuts:** Detects direct booking platforms (`Calendly`, `Fresha`, `OpenTable`, `Mindbody`, `Booksy`) and `wa.me` WhatsApp triggers.
- **Shareable Scorecard & Live Badge:** Outputs a live report link (`https://ocavita.com/en/report/<domain>`) and an embeddable SVG speed badge (`https://ocavita.com/api/badge?domain=<domain>`).

## Built by OcaVita

Need slow client sites fixed asynchronously in 48 hours to 21 days? See fixed USD pricing at https://ocavita.com/en/pricing, NDA agency white-label delivery at https://ocavita.com/en/white-label, or our 20% partner program at https://ocavita.com/en/partners.
