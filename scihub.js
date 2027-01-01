#!/usr/bin/env node
/**
 * scihub — fetch research-paper PDFs by DOI. Zero dependencies, single file.
 *
 * CLI:
 *   scihub <doi> [doi2 ...]          download the given DOIs
 *   scihub -f dois.txt               read DOIs from file (one per line, # = comment)
 *     -o <dir>   output directory (default ./downloads)
 *     -m <url>   preferred mirror, tried first (default: sci-hub.ee, then .ru, .st)
 *     -v         print version
 *
 * As a module:
 *   const { downloadDoi } = require('scihub-cli');
 *   const r = await downloadDoi('10.1021/bi050765p', { outDir: 'pdfs' });
 *   // r = { doi, status: 'ok'|'skipped'|'failed', file?, size?, mirror? }
 */
'use strict';
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');

const VERSION = '1.0.0';
const MIRRORS = ['https://sci-hub.ee', 'https://sci-hub.ru', 'https://sci-hub.st'];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const MIN_PDF = 50000;   // smaller "PDFs" are HTML stubs / error pages
const DELAY_MS = 2000;   // politeness delay between DOIs

/* ---------- tiny GET: follows redirects, buffers the body ---------- */
function get(url, { headers = {}, timeout = 30000, depth = 0 } = {}) {
  return new Promise((resolve, reject) => {
    if (depth > 5) return reject(new Error('too many redirects'));
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { headers: { 'User-Agent': UA, ...headers } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(get(new URL(res.headers.location, url).href, { headers, timeout, depth: depth + 1 }));
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks) }));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(timeout, () => req.destroy(new Error('timeout')));
  });
}

const isPdf = b => b.length > 4 && b.subarray(0, 5).equals(Buffer.from('%PDF-'));
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- one attempt against one mirror ---------- */
async function tryMirror(doi, mirror) {
  let page;
  try { page = await get(`${mirror}/${doi}`); }
  catch (e) { return { status: 'error', msg: e.message }; }

  const html = page.body.toString('utf8');
  // A PDF link's presence is the ground truth; captcha keywords only
  // diagnose *why* extraction failed.
  const pdfUrl =
    html.match(/data="(https?:[^"]+\.pdf[^"]*)"/i)?.[1] ||        // <object data=...>
    html.match(/citation_pdf_url[^>]*content="([^"]+)"/i)?.[1] || // <meta name=...>
    html.match(/(?:src|href)="(https?:[^"]+\.pdf[^"]*)"/i)?.[1];  // <iframe>/<a>

  if (!pdfUrl) {
    return /altcha|captcha|challenge|firewall|人机验证/i.test(html)
      ? { status: 'captcha' }
      : { status: 'missing' };  // page rendered, DOI simply not in the DB
  }

  let pdf;
  try {
    pdf = await get(pdfUrl, { headers: { Referer: new URL(pdfUrl).origin + '/' }, timeout: 90000 });
  } catch (e) { return { status: 'error', msg: e.message }; }

  if (!isPdf(pdf.body) || pdf.body.length < MIN_PDF)
    return { status: 'invalid', msg: `HTTP ${pdf.status}, ${pdf.body.length} B, not a PDF` };
  return { status: 'ok', pdf: pdf.body };
}

/* ---------- public API ---------- */

/** True if `file` already looks like a complete PDF. Reads only the header. */
function existingPdf(file) {
  try {
    const fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(5);
    const n = fs.readSync(fd, head, 0, 5, 0);
    const size = fs.fstatSync(fd).size;
    fs.closeSync(fd);
    return n === 5 && isPdf(head) && size >= MIN_PDF;
  } catch { return false; }
}

/**
 * Download one DOI, trying mirrors in order. Stops early on 'missing'
 * (all mirrors share the same database). Never throws; reports via status.
 */
async function downloadDoi(doi, { outDir = './downloads', mirrors = MIRRORS } = {}) {
  const file = path.join(outDir, doi.replace(/[\/\\?&:*"<>|\s]/g, '_') + '.pdf');
  if (existingPdf(file)) return { doi, status: 'skipped', file };

  for (const mirror of mirrors) {
    const r = await tryMirror(doi, mirror);
    if (r.status === 'ok') {
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(file, r.pdf);
      return { doi, status: 'ok', file, size: r.pdf.length, mirror };
    }
    if (r.status === 'missing') break;  // not in DB — other mirrors won't have it
  }
  return { doi, status: 'failed' };
}

/* ---------- CLI ---------- */
function parseArgs(argv) {
  const o = { dois: [], outDir: './downloads', mirror: null, file: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-o' || a === '--out') o.outDir = argv[++i];
    else if (a === '-m' || a === '--mirror') o.mirror = argv[++i];
    else if (a === '-f' || a === '--file') o.file = argv[++i];
    else if (a === '-v' || a === '--version') { console.log(VERSION); process.exit(0); }
    else if (a === '-h' || a === '--help') {
      console.log('Usage: scihub <doi> [doi...] [-f dois.txt] [-o outDir] [-m mirror]');
      process.exit(0);
    } else if (a.startsWith('-')) { console.error(`Unknown option: ${a}`); process.exit(1); }
    else o.dois.push(a);
  }
  if (o.file) {
    o.dois.push(...fs.readFileSync(o.file, 'utf8').split(/\r?\n/)
      .map(s => s.trim()).filter(s => s && !s.startsWith('#')));
  }
  return o;
}

async function main() {
  const a = parseArgs(process.argv);
  if (!a.dois.length) {
    console.error('No DOIs given. Usage: scihub <doi> [doi...] | -f dois.txt   (-h for help)');
    process.exit(1);
  }
  const mirrors = a.mirror ? [a.mirror, ...MIRRORS.filter(m => m !== a.mirror)] : MIRRORS;
  console.log(`scihub: ${a.dois.length} DOI(s) -> ${path.resolve(a.outDir)}`);
  console.log(`mirrors: ${mirrors.join(', ')}\n`);

  const failed = [];
  let ok = 0, skipped = 0;
  for (let i = 0; i < a.dois.length; i++) {
    const doi = a.dois[i];
    const tag = `[${i + 1}/${a.dois.length}]`;
    const r = await downloadDoi(doi, { outDir: a.outDir, mirrors });
    if (r.status === 'ok') {
      ok++;
      console.log(`${tag} ${doi}  OK   ${(r.size / 1024).toFixed(0)} KB  via ${new URL(r.mirror).host}`);
    } else if (r.status === 'skipped') {
      skipped++;
      console.log(`${tag} ${doi}  skip (already downloaded)`);
    } else {
      failed.push(doi);
      console.log(`${tag} ${doi}  FAIL`);
    }
    if (i < a.dois.length - 1) await sleep(DELAY_MS);
  }

  console.log(`\n${ok} ok, ${skipped} skipped, ${failed.length} failed`);
  if (failed.length) {
    console.log('\nFailed DOIs (retry later or fetch manually):\n' + failed.map(d => '  ' + d).join('\n'));
    process.exitCode = 1;
  }
}

module.exports = { downloadDoi, MIRRORS, VERSION };
if (require.main === module) main().catch(e => { console.error('fatal:', e.message); process.exit(1); });