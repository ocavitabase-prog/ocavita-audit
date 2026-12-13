#!/usr/bin/env node
/**
 * ocavita-audit: Zero-dependency live speed, AI-SEO, and conversion CLI scanner.
 * Usage:
 *   npx ocavita-audit https://example.com [--json]
 */

import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export function normalizeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) throw new Error('Missing URL. Usage: ocavita-audit https://example.com [--json]');
  const full = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  const u = new URL(full);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http and https URLs are supported.');
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || !host.includes('.') || net.isIP(host) !== 0) {
    throw new Error('Only public domains can be audited.');
  }
  return u;
}

export function analyzeHtml({ url, status, ttfbMs, html, hasMx }) {
  const htmlKb = Math.round(Buffer.byteLength(html, 'utf8') / 1024);
  const scriptCount = (html.match(/<script\b/gi) || []).length;
  const imgTags = html.match(/<img\b[^>]*>/gi) || [];
  const raster = imgTags.filter((t) => !/\.svg(\?|["'\s>])/i.test(t));
  const modernImgs = raster.filter((t) =>
    /\.webp|\.avif|format=webp|image\/webp|\/_next\/image/i.test(t)
  ).length;
  const hasSchema = /application\/ld\+json/i.test(html);
  const hasMetaDesc = /<meta[^>]+name=["']description["'][^>]*content=["'][^"']{20,}/i.test(html);
  const hasGa4 = /googletagmanager\.com|gtag\(|G-[A-Z0-9]{6,}/i.test(html);
  const hasWhatsapp = /wa\.me\/|api\.whatsapp\.com/i.test(html);
  const hasBooking =
    /calendly\.com|fresha\.com|treatwell|booksy|mindbody|opentable|sevenrooms|resy\.com|booking/i.test(html);

  let score = 100;
  const issues = [];
  if (status >= 400) {
    score = 18;
    issues.push(`HTTP ${status} error returned`);
  } else {
    if (ttfbMs > 2000) {
      score -= 22;
      issues.push(`Slow TTFB (${ttfbMs} ms; target <500 ms)`);
    } else if (ttfbMs > 1000) {
      score -= 10;
      issues.push(`Moderate TTFB (${ttfbMs} ms; target <500 ms)`);
    }
    if (htmlKb > 350 || scriptCount > 40) {
      score -= 16;
      issues.push(`Heavy payload (${htmlKb} KB HTML, ${scriptCount} scripts)`);
    } else if (htmlKb > 180 || scriptCount > 25) {
      score -= 8;
      issues.push(`Medium payload (${htmlKb} KB HTML, ${scriptCount} scripts)`);
    }
    if (raster.length >= 4 && modernImgs / raster.length < 0.5) {
      score -= 14;
      issues.push(`Legacy images (${modernImgs}/${raster.length} WebP/AVIF)`);
    }
    if (!hasSchema || !hasMetaDesc) {
      score -= 14;
      issues.push(`Missing search metadata (meta=${hasMetaDesc}, schema=${hasSchema})`);
    }
    if (!hasWhatsapp && !hasBooking) {
      score -= 10;
      issues.push('No direct WhatsApp or booking link detected in opening HTML');
    }
  }
  score = Math.max(18, Math.min(98, score));
  const domain = new URL(url).hostname;
  return {
    ok: status > 0 && status < 400,
    domain,
    url,
    httpStatus: status,
    score,
    ttfbMs,
    htmlKb,
    scriptCount,
    totalImgs: raster.length,
    modernImgs,
    hasSchema,
    hasMetaDesc,
    hasGa4,
    hasWhatsapp,
    hasBooking,
    hasMx,
    issues,
    shareableReportUrl: `https://ocavita.com/en/report/${encodeURIComponent(domain)}`,
    badgeUrl: `https://ocavita.com/api/badge?domain=${encodeURIComponent(domain)}`,
  };
}

export async function auditUrl(rawUrl) {
  const u = normalizeUrl(rawUrl);
  let hasMx = false;
  try {
    const mx = await dns.resolveMx(u.hostname.replace(/^www\./, ''));
    hasMx = Array.isArray(mx) && mx.length > 0;
  } catch {
    hasMx = false;
  }

  const start = Date.now();
  const res = await fetch(u.toString(), {
    redirect: 'follow',
    headers: { 'User-Agent': 'ocavita-audit-cli/1.0 (+https://ocavita.com/en/audit)' },
    signal: AbortSignal.timeout(10_000),
  });
  const html = await res.text();
  const ttfbMs = Date.now() - start;
  return analyzeHtml({ url: res.url || u.toString(), status: res.status, ttfbMs, html, hasMx });
}

const isCliMain = (() => {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
})();

if (isCliMain) {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const target = args.find((a) => !a.startsWith('--'));
  if (!target) {
    console.error('Usage: ocavita-audit https://example.com [--json]');
    process.exit(1);
  }
  auditUrl(target)
    .then((r) => {
      if (asJson) {
        console.log(JSON.stringify(r, null, 2));
        return;
      }
      console.log(`\nOcaVita Live Audit: ${r.domain}`);
      console.log(`Score:   ${r.score}/100  |  HTTP ${r.httpStatus}  |  TTFB ${r.ttfbMs} ms  |  ${r.htmlKb} KB HTML`);
      console.log(`Images:  ${r.modernImgs}/${r.totalImgs} modern  |  Schema: ${r.hasSchema ? 'Yes' : 'No'}  |  MX: ${r.hasMx ? 'Yes' : 'No'}`);
      console.log(`Convert: Booking=${r.hasBooking ? 'Yes' : 'No'}  |  WhatsApp=${r.hasWhatsapp ? 'Yes' : 'No'}  |  GA4=${r.hasGa4 ? 'Yes' : 'No'}`);
      if (r.issues.length) {
        console.log('\nDetected Bottlenecks:');
        for (const issue of r.issues) console.log(`  - ${issue}`);
      } else {
        console.log('\nNo major speed or structure bottlenecks detected.');
      }
      console.log(`\nShareable Scorecard: ${r.shareableReportUrl}`);
      console.log(`Live SVG Badge:      ${r.badgeUrl}`);
      console.log(`Need it fixed in 7d? https://ocavita.com/en/pricing\n`);
    })
    .catch((err) => {
      console.error(`Error: ${err?.message || String(err)}`);
      process.exit(1);
    });
}
