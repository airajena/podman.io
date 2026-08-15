#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { DOCUMENTS } from './docs-migration-manifest.mjs';

const PODMAN_REPO = process.argv[2] || '../podman';

let errorCount = 0;
let warningCount = 0;

function log(msg) {
  console.log(msg);
}

function warn(label, msg) {
  console.log(`  WARN  ${label}: ${msg}`);
  warningCount++;
}

function error(label, msg) {
  console.log(`  ERROR ${label}: ${msg}`);
  errorCount++;
}

function countLinks(body) {
  const withoutImages = body.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '');
  const links = withoutImages.match(/\[([^\]]+)\]\(([^)]+)\)/g);
  return links ? links.length : 0;
}

function countImages(body) {
  const imgPattern = /!\[([^\]]*)\]\(([^)]+)\)/g;
  let count = 0;
  let match;
  while ((match = imgPattern.exec(body)) !== null) {
    count++;
  }
  return count;
}

function countCodeBlocks(body) {
  const codePattern = /^```[\s\S]*?^```/gm;
  const matches = body.match(codePattern);
  return matches ? matches.length : 0;
}

function countHeadings(body) {
  const bodyStripped = body.replace(/^```[\s\S]*?^```/gm, '');

  let count = 0;

  const atxPattern = /^#+\s/gm;
  const atxMatches = bodyStripped.match(atxPattern);
  if (atxMatches) count += atxMatches.length;

  const setextPattern = /^.+\n^[=\-]+$/gm;
  const setextMatches = bodyStripped.match(setextPattern);
  if (setextMatches) count += setextMatches.length;

  return count;
}

function validateDocument(doc) {
  const slug = doc.route.split('/').pop();
  const migratedPath = `docs/tutorials/${slug}.md`;

  if (!fs.existsSync(migratedPath)) {
    error(slug, `file not found: ${migratedPath}`);
    return;
  }

  const srcPath = path.join(PODMAN_REPO, doc.source);
  if (!fs.existsSync(srcPath)) {
    error(slug, `source not found: ${srcPath}`);
    return;
  }

  const srcBody = fs.readFileSync(srcPath, 'utf-8').replace(/\r\n/g, '\n');
  const migratedBody = fs.readFileSync(migratedPath, 'utf-8');

  const frontMatterMatch = migratedBody.match(/^---\n[\s\S]*?\n---\n/);
  let migratedMarkdown = frontMatterMatch
    ? migratedBody.substring(frontMatterMatch[0].length).trim()
    : migratedBody.trim();

  const bodyWithoutCode = migratedMarkdown.replace(/^```[\s\S]*?^```/gm, '');
  const h1s = bodyWithoutCode.match(/^#\s+.+/gm) || [];
  if (h1s.length > 1) {
    error(slug, `duplicate h1 detected: ${h1s.length} found`);
  }

  const srcCodeBlocks = countCodeBlocks(srcBody);
  const dstCodeBlocks = countCodeBlocks(migratedMarkdown);
  if (srcCodeBlocks !== dstCodeBlocks) {
    error(slug, `code-block count changed: source has ${srcCodeBlocks}, migrated has ${dstCodeBlocks}`);
  }

  const srcLinks = countLinks(srcBody);
  const dstLinks = countLinks(migratedMarkdown);
  if (srcLinks !== dstLinks) {
    error(slug, `link count changed: source has ${srcLinks}, migrated has ${dstLinks}`);
  }

  const srcImages = countImages(srcBody);
  const dstImages = countImages(migratedMarkdown);
  if (dstImages > srcImages) {
    error(slug, `image count increased: source has ${srcImages}, migrated has ${dstImages}`);
  }

  const expectedAssets = doc.assets.length;
  const logoDropped = 1;
  const maxImagesDropped = logoDropped + (srcImages - 1 - expectedAssets);
  if (dstImages < srcImages - maxImagesDropped) {
    error(slug, `too many images dropped: source has ${srcImages}, lost more than logo+escapees (expected at least ${srcImages - maxImagesDropped}, got ${dstImages})`);
  }

  const srcHeadings = countHeadings(srcBody);
  const dstHeadings = countHeadings(migratedMarkdown);
  const expectedHeadings = srcHeadings - 1;
  if (dstHeadings !== expectedHeadings) {
    error(slug, `heading count mismatch: source has ${srcHeadings}, removed 1 title, expected ${expectedHeadings}, migrated has ${dstHeadings}`);
  }

  for (const asset of doc.assets) {
    const assetPath = `docs/tutorials/${asset}`;
    if (!fs.existsSync(assetPath)) {
      error(slug, `asset not found: ${assetPath}`);
    }
  }

  const absoluteUrlPattern = /https:\/\/podman\.io\/docs\//g;
  if (absoluteUrlPattern.test(migratedMarkdown)) {
    warn(slug, 'absolute podman.io link could be an internal route');
  }
}

function main() {
  log('node scripts/validate-docs.mjs');

  for (const doc of DOCUMENTS) {
    validateDocument(doc);
  }

  log(`${errorCount} error(s), ${warningCount} warning(s)`);

  if (errorCount > 0) {
    process.exit(1);
  }
}

main();
