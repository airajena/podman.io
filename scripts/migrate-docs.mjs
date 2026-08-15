#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { DOCUMENTS } from './docs-migration-manifest.mjs';

const DRY_RUN = process.argv.includes('--check');
const PODMAN_REPO = process.argv[2] || '../podman';

function log(msg) {
  console.log(msg);
}

function warn(msg) {
  console.log(`  WARN: ${msg}`);
}

function error(msg) {
  console.error(`  ERROR: ${msg}`);
  process.exit(1);
}

const LINK_RULES = [
  {
    name: 'podman.io URLs -> internal route',
    match: /https:\/\/podman\.io(\/docs\/.*)/g,
    replace: (_m, path) => path,
  },
  {
    name: 'generated man-page SOURCE -> rendered reference docs',
    match: /https:\/\/github\.com\/[\w-]+\/podman\/blob\/main\/docs\/source\/markdown\/([\w.-]+)\.md/g,
    replace: (_m, page) => `https://docs.podman.io/en/latest/markdown/${page}.html`,
  },
  {
    name: 'generated man-page raw HTML -> reference docs',
    match: /https:\/\/github\.com\/containers\/podman\/blob\/main\/docs\/source\/markdown\/([\w.-]+)\.1\.md/g,
    replace: (_m, page) => `https://docs.podman.io/en/latest/markdown/${page}.html`,
  },
  {
    name: 'relative podman repo README -> GitHub blob',
    match: /\]\(\.\.\/\.\.\/README\.md(#[\w-]+)?\)/g,
    replace: (_m, anchor = '') => `](https://github.com/containers/podman/blob/main/README.md${anchor})`,
  },
  {
    name: 'raw docs.podman.io references preserved',
  },
];

function transformLinks(body) {
  let result = body;
  for (const rule of LINK_RULES) {
    if (rule.match) {
      result = result.replace(rule.match, rule.replace);
    }
  }
  return result;
}

function stripSourceTitle(body) {
  let lines = body.split('\n');

  if (lines[0].startsWith('![PODMAN logo]') || lines[0].startsWith('![podman logo]')) {
    lines.shift();
    while (lines.length > 0 && lines[0].trim() === '') {
      lines.shift();
    }
  }

  body = lines.join('\n');

  lines = body.split('\n');
  let idx = 0;

  if (idx < lines.length && lines[idx].startsWith('#')) {
    lines.splice(idx, 1);
  } else if (idx + 1 < lines.length && /^[=\-]+$/.test(lines[idx + 1])) {
    lines.splice(idx, 2);
  }

  body = lines.join('\n').trim();
  return body;
}

function transformAssets(body, doc) {
  let result = body;

  for (const asset of doc.assets) {
    const escapedAsset = asset.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`!\\[([^\\]]+)\\]\\(${escapedAsset}\\)`, 'g');
    result = result.replace(pattern, `![${asset}](./${asset})`);
  }

  const escapedImgPattern = /!\[([^\]]+)\]\(\.\.\/.*?\)/g;
  const escapedMatches = body.match(escapedImgPattern);
  if (escapedMatches) {
    for (const match of escapedMatches) {
      warn(`dropped image "${match}" — escapes docs tree`);
      result = result.replace(new RegExp(match.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '');
    }
  }

  return result;
}

function buildFrontMatter(doc) {
  const slug = doc.route.split('/').pop();
  const title = slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

  return `---
title: "${title}"
description: "Learn about ${slug.replace(/-/g, ' ')}"
sidebar_position: ${doc.sidebarPosition}
---`;
}

function migrateDocument(doc) {
  const srcPath = path.join(PODMAN_REPO, doc.source);

  if (!fs.existsSync(srcPath)) {
    error(`Source not found: ${srcPath}`);
  }

  let body = fs.readFileSync(srcPath, 'utf-8');

  body = body.replace(/\r\n/g, '\n');
  body = stripSourceTitle(body);
  body = transformAssets(body, doc);
  body = transformLinks(body);

  const frontMatter = buildFrontMatter(doc);
  const output = `${frontMatter}\n\n${body}\n`;

  if (!DRY_RUN) {
    const docsDir = 'docs/tutorials';
    if (!fs.existsSync(docsDir)) {
      fs.mkdirSync(docsDir, { recursive: true });
    }

    const slug = doc.route.split('/').pop();
    const outputPath = path.join(docsDir, `${slug}.md`);
    fs.writeFileSync(outputPath, output);

    for (const asset of doc.assets) {
      const srcAsset = path.join(PODMAN_REPO, 'docs/tutorials', asset);
      const dstAsset = path.join(docsDir, asset);
      if (fs.existsSync(srcAsset)) {
        fs.copyFileSync(srcAsset, dstAsset);
      } else {
        warn(`asset not found: ${srcAsset}`);
      }
    }
  }

  const slug = doc.route.split('/').pop();
  const assetInfo = doc.assets.length > 0 ? ` (${doc.assets.length} assets)` : '';
  log(`  MIGRATED  ${path.basename(doc.source)} -> ${slug}.md${assetInfo}`);
}

function main() {
  if (DRY_RUN) {
    log('DRY RUN -- no files will be written\n');
  }

  log(`node scripts/migrate-docs.mjs`);

  let migratedCount = 0;
  for (const doc of DOCUMENTS) {
    try {
      migrateDocument(doc);
      migratedCount++;
    } catch (e) {
      log(`  ERROR: ${doc.source}: ${e.message}`);
    }
  }

  log(`${migratedCount}/${DOCUMENTS.length} documents migrated`);

  if (migratedCount < DOCUMENTS.length) {
    process.exit(1);
  }
}

main();
