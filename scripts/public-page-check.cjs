#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const siteRoot = path.resolve(process.argv[2] || '_site');
const pages = ['index.html', 'about.html', 'interests.html', 'travel.html', 'blog/index.html', 'blog/archive.html', 'govt-calendar.html'];
const failures = [];

function fail(page, message) {
  failures.push(page + ': ' + message);
}

function read(relativePath) {
  const absolutePath = path.join(siteRoot, relativePath);
  if (!fs.existsSync(absolutePath)) throw new Error('Required built file is missing: ' + relativePath);
  return fs.readFileSync(absolutePath, 'utf8');
}

function attributes(source) {
  const result = Object.create(null);
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let match;
  while ((match = pattern.exec(source))) {
    result[match[1].toLowerCase()] = match[2] ?? match[3] ?? match[4] ?? '';
  }
  return result;
}

function tags(html, name) {
  const pattern = new RegExp('<' + name + '\\b([^>]*)>', 'gi');
  return [...html.matchAll(pattern)].map(match => attributes(match[1]));
}

for (const page of pages) {
  let html;
  try {
    html = read(page);
  } catch (error) {
    fail(page, error.message);
    continue;
  }

  const visibleMarkup = html
    .replace(/<template\b[\s\S]*?<\/template>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');

  if (!/<html\b[^>]*\blang\s*=/i.test(visibleMarkup)) fail(page, 'HTML language is not declared');
  if (!/<title\b[^>]*>\s*[\s\S]*?\s*<\/title>/i.test(visibleMarkup)) fail(page, 'document title is missing');

  const viewport = tags(visibleMarkup, 'meta')
    .some(item => item.name === 'viewport' && item.content);
  if (!viewport) fail(page, 'responsive viewport metadata is missing');

  const mainLandmarks = tags(visibleMarkup, 'main');
  if (mainLandmarks.length !== 1) fail(page, 'expected one main landmark; found ' + mainLandmarks.length);
  const main = mainLandmarks[0];
  if (main && !main.id) fail(page, 'main landmark needs a stable id');
  if (main && main.tabindex !== '-1') fail(page, 'main landmark must use tabindex="-1" for skip-link focus');

  const navigation = tags(visibleMarkup, 'nav');
  if (!navigation.some(item => item['aria-label'] || item['aria-labelledby'])) {
    fail(page, 'navigation landmark needs an accessible name');
  }

  const skipLinks = tags(visibleMarkup, 'a')
    .filter(item => /\bskip(?:-link)?\b/i.test(item.class || ''));
  if (!main || !skipLinks.some(item => item.href === '#' + main.id)) {
    fail(page, 'skip link does not point to the main landmark');
  }

  const headingCount = tags(visibleMarkup, 'h1').length;
  if (headingCount !== 1) fail(page, 'expected one page-level h1; found ' + headingCount);

  const ids = [...visibleMarkup.matchAll(/\bid=["']([^"']+)["']/gi)].map(match => match[1]);
  const seen = new Set();
  const duplicates = new Set();
  for (const id of ids) {
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  if (duplicates.size) fail(page, 'duplicate element id(s): ' + [...duplicates].join(', '));

  for (const image of tags(visibleMarkup, 'img')) {
    if (!Object.prototype.hasOwnProperty.call(image, 'alt')) {
      fail(page, 'an image is missing its alt attribute');
      break;
    }
  }

  for (const link of tags(visibleMarkup, 'a')) {
    if (link.target === '_blank') {
      const rel = (link.rel || '').toLowerCase().split(/\s+/);
      if (!rel.includes('noopener') || !rel.includes('noreferrer')) {
        fail(page, 'a new-tab link is missing rel="noopener noreferrer"');
        break;
      }
    }
  }
}

try {
  const dashboardCss = read('dashboard.css');
  const calendarCss = read('govt-calendar.css');
  if (!dashboardCss.includes(':focus-visible') || !calendarCss.includes(':focus-visible')) {
    fail('shared styles', 'visible keyboard-focus styling is missing');
  }
  if (!calendarCss.includes('prefers-reduced-motion:reduce')) {
    fail('shared styles', 'reduced-motion preference is not respected');
  }
} catch (error) {
  fail('shared styles', error.message);
}

if (failures.length) {
  console.error('Public page accessibility smoke check failed:');
  for (const message of failures) console.error(' - ' + message);
  process.exitCode = 1;
} else {
  console.log('Public page accessibility smoke check passed (' + pages.length + ' pages).');
}
