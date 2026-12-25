#!/usr/bin/env node
// Repository privacy guard.
// Usage:
//   node tools/check-sensitive.mjs            # scan tracked + untracked (non-ignored) files
//   node tools/check-sensitive.mjs --staged   # scan files staged for the next commit
//
// The local word list lives at <repo>/.sensitive-words.txt and is ignored by git.
// Format: one term per line; blank lines and lines starting with # are ignored;
// lines starting with "re:" are regular expressions, everything else is a
// case-insensitive literal substring.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wordFile = path.join(repoRoot, '.sensitive-words.txt');
const staged = process.argv.includes('--staged');

const builtinRules = [
  { name: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'github-token', re: /\b(?:ghp|gho|ghu|ghs|github_pat)_[A-Za-z0-9_]{20,}\b/ },
  { name: 'aws-access-key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'hex32-id', re: /\b[0-9A-Fa-f]{32}\b/ },
  { name: 'windows-user-path', re: /C:[\\/]Users[\\/](?!<user>)[^\\/\s"'`]+/ },
  { name: 'unix-user-path', re: /\/(?:home|Users)\/(?!<user>)[^/\s"'`]+/ },
  { name: 'session-path', re: /\.sessions[\\/]\d+/ },
  { name: 'gemini-chat-url', re: /gemini\.google\.com\/app\/[0-9A-Za-z_-]+/ },
];

const rules = [...builtinRules];
if (fs.existsSync(wordFile)) {
  const lines = fs.readFileSync(wordFile, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('re:')) {
      try {
        rules.push({ name: `wordlist-re:${line.slice(3)}`, re: new RegExp(line.slice(3), 'i') });
      } catch (err) {
        console.error(`[check-sensitive] invalid regex in ${wordFile}: ${line}`);
        process.exit(2);
      }
    } else {
      rules.push({ name: `wordlist:${line}`, re: new RegExp(line.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
    }
  }
} else {
  console.warn('[check-sensitive] .sensitive-words.txt not found; using built-in rules only.');
}

function git(args, encoding = 'utf8') {
  return execFileSync('git', ['-C', repoRoot, ...args], { encoding, maxBuffer: 64 * 1024 * 1024 });
}

function listFiles() {
  if (staged) {
    const out = git(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']);
    return out.split('\0').filter(Boolean).map((p) => ({ path: p, content: git(['show', `:${p}`]) }));
  }
  const out = git(['ls-files', '-z', '--cached', '--others', '--exclude-standard']);
  const names = [...new Set(out.split('\0').filter(Boolean))];
  return names.map((p) => ({ path: p, content: fs.readFileSync(path.join(repoRoot, p), 'utf8') }));
}

let violations = 0;
let files;
try {
  files = listFiles();
} catch (err) {
  console.error(`[check-sensitive] failed to list files: ${err.message}`);
  process.exit(2);
}
for (const { path: rel, content } of files) {
  if (rel === '.sensitive-words.txt' || rel === '.sensitive-words.local.txt') continue;
  if (/\.(png|jpe?g|gif|webp|ico|zip|gz|woff2?|pdf)$/i.test(rel)) continue;
  for (const rule of rules) {
    const m = content.match(rule.re);
    if (m) {
      violations++;
      console.error(`[check-sensitive] ${rel}: matched ${rule.name}: ${JSON.stringify(m[0].slice(0, 80))}`);
    }
  }
  for (const rule of rules) {
    if (rule.re.test(rel)) {
      violations++;
      console.error(`[check-sensitive] filename ${rel}: matched ${rule.name}`);
    }
  }
}
const mode = staged ? 'staged files' : 'repository files';
console.log(`[check-sensitive] scanned ${files.length} ${mode}, ${rules.length} rules, violations=${violations}`);
process.exit(violations ? 1 : 0);