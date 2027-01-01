---
name: scihub
description: >
  Download academic paper PDFs by DOI using Sci-Hub mirrors. Use when the user
  asks to fetch/download a research paper, get a PDF from a DOI, or retrieve an
  article. Handles single or batch DOIs, automatic mirror fallback, and skips
  files already downloaded.
---

# Sci-Hub DOI Downloader

Fetch research-paper PDFs by DOI. Zero-dependency, single-file tool.

## When to use this skill

- The user gives one or more DOIs and wants the PDF(s).
- The user asks to "download a paper", "get the PDF", or "retrieve this article" and provides a DOI.
- A batch of DOIs needs to be fetched into a folder.

## One-time install

Prefer `npx` (no install needed). If you want the `scihub` command available:

```bash
npm install -g scihub-cli
```

If npm is unavailable, grab the single file:

```bash
curl -fsSL https://raw.githubusercontent.com/frankdog19/scihub-cli/main/scihub.js -o scihub && chmod +x scihub
```

## How to run it

```bash
scihub <doi> [doi2 ...] [-o <outDir>] [-f <doiFile>] [-m <mirrorUrl>]
```

| Flag | Meaning |
|------|---------|
| `<doi>` | One or more DOIs, e.g. `10.1021/bi050765p` |
| `-o <dir>` | Output directory (default `./downloads`) |
| `-f <file>` | Read DOIs from a file, one per line (`#` lines are comments) |
| `-m <url>` | Preferred mirror, tried first (falls back to sci-hub.ee / .ru / .st) |

Examples:

```bash
scihub 10.1021/bi050765p
scihub -f paper_dois.txt -o pdfs/
scihub -m https://sci-hub.ru 10.1002/bip.23006
```

## What to expect

- Prints one line per DOI: `OK` / `skip` / `FAIL`.
- Exits with code `1` if any DOI failed; lists the failed DOIs at the end.
- Skips DOIs whose valid PDF is already present (safe to re-run).
- Some DOIs are not in Sci-Hub's database, or every mirror returns a CAPTCHA.
  Those fail gracefully — report them, don't retry endlessly.

## Notes

- Filenames are the DOI with `/ \ ? & : * " < > |` replaced by `_`.
- Use for legitimate research access. Respect local law and copyright.