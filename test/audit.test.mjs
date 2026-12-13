import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeHtml, normalizeUrl } from '../bin/ocavita-audit.mjs';

test('normalizeUrl rejects localhost and private IP literals', () => {
  assert.throws(() => normalizeUrl('http://localhost:3000'));
  assert.throws(() => normalizeUrl('http://127.0.0.1'));
  assert.equal(normalizeUrl('example.com').href, 'https://example.com/');
});

test('analyzeHtml computes realistic score and flags bottlenecks', () => {
  const slow = analyzeHtml({
    url: 'https://slowstudio.example/',
    status: 200,
    ttfbMs: 2400,
    html: '<html><head><title>Slow</title></head><body><img src="a.jpg"><img src="b.jpg"><img src="c.jpg"><img src="d.jpg"></body></html>',
    hasMx: true,
  });
  assert.equal(slow.ok, true);
  assert.ok(slow.score < 60, `expected low score, got ${slow.score}`);
  assert.ok(slow.issues.length >= 3);
  assert.equal(slow.shareableReportUrl, 'https://ocavita.com/en/report/slowstudio.example');

  const fast = analyzeHtml({
    url: 'https://faststudio.example/',
    status: 200,
    ttfbMs: 220,
    html: '<html><head><meta name="description" content="Fast modern studio website ready for bookings."><script type="application/ld+json">{}</script></head><body><a href="https://wa.me/15551234567">Book</a><img src="hero.webp"></body></html>',
    hasMx: true,
  });
  assert.equal(fast.score, 98);
  assert.deepEqual(fast.issues, []);
});
