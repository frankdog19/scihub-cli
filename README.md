# scihub-cli

**Fetch any research paper by DOI, from the command line.** One file. Zero dependencies.

```bash
curl -fsSL https://raw.githubusercontent.com/frankdog19/scihub-cli/main/scihub.js -o scihub && chmod +x scihub
./scihub 10.1021/bi050765p         # → a verified PDF, in seconds
```

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
![dependencies: none](https://img.shields.io/badge/dependencies-none-brightgreen)
![single file](https://img.shields.io/badge/single-file-blue.svg)

---

## Why

Most "download a paper by DOI" tools are heavy: a pile of dependencies, a build step, code you can't audit at a glance. This is the opposite — **one ~180-line file you can read top to bottom**, doing exactly one thing well.

- 🔍 **DOI in, PDF out** — one command, no browser, no account
- 🪶 **Zero dependencies** — nothing to install, nothing to trust blindly
- 🔁 **Mirror fallback** — tries several Sci-Hub mirrors until one works
- 🛡️ **Integrity checks** — validates the `%PDF` header and a minimum size, so HTML error stubs never masquerade as papers
- ⏭️ **Idempotent** — re-running skips files you already have; safe to script
- 🧩 **Three ways in** — CLI, Node module, or an [agent skill](#use-it-as-an-agent-skill)

## Install

Grab the single file — no npm, no build step, no dependencies:

```bash
curl -fsSL https://raw.githubusercontent.com/frankdog19/scihub-cli/main/scihub.js -o scihub && chmod +x scihub
```

`./scihub` is now ready. (On Windows, run it from Git Bash, or invoke it directly with `node scihub.js`.)

## Usage

```bash
./scihub 10.1021/bi050765p                     # one paper
./scihub 10.1021/aaa 10.1002/bbb 10.1126/ccc   # several at once
./scihub -f dois.txt -o pdfs/                  # from a file, custom output dir
./scihub -m https://sci-hub.ru 10.1021/aaa     # pin a mirror (tried first)
```

Example output:

```text
scihub: 3 DOI(s) -> /home/you/pdfs
mirrors: https://sci-hub.ee, https://sci-hub.ru, https://sci-hub.st

[1/3] 10.1021/aaa   OK    950 KB  via sci-hub.ee
[2/3] 10.1002/bbb   skip (already downloaded)
[3/3] 10.1126/ccc   FAIL

2 ok, 1 skipped, 1 failed

Failed DOIs (retry later or fetch manually):
  10.1126/ccc
```

Exits non-zero if any DOI failed, so it drops cleanly into shell pipelines and CI.

## Use it as a module

```js
const { downloadDoi } = require('./scihub');

const r = await downloadDoi('10.1021/bi050765p', { outDir: 'pdfs' });
// → { doi, status: 'ok' | 'skipped' | 'failed', file, size, mirror }
```

## Use it as an agent skill

```bash
npx skills add frankdog19/scihub-cli
```

One command installs the `scihub` skill for your agent through the [skills](https://github.com/vercel-labs/skills) CLI. It auto-detects your agent (Claude Code, Cursor, Codex, 50+ others), fetches this repo, and drops the skill into `.agents/skills/scihub/`.

- Add `--yes` to skip prompts (non-interactive / CI)
- Add `-g` to install globally instead of per-project

Prefer it by hand? Just copy [`SKILL.md`](SKILL.md) into your agent's skills directory.

## How it works

1. Requests `https://<mirror>/<doi>`
2. Pulls the PDF link out of the returned page
3. Downloads it with the correct `Referer`, verifies it's a real PDF, saves it

That's the whole trick. No headless browser, no JS challenge solving, no API keys.

## Limits (being honest)

- Only works for papers **Sci-Hub actually has**. Not-in-database DOIs and mirrors that throw a CAPTCHA are reported as failures, not silently faked.
- Mirrors come and go. If the defaults stop working, pass a live one with `-m`, or edit `MIRRORS` in the file.

## Legal note

Sci-Hub provides access to papers sitting behind publisher paywalls. **Its legality varies by jurisdiction and is contested in many countries.** This tool is provided for research and personal access. You are responsible for complying with the laws that apply to you.

## License

[MIT](LICENSE)