/**
 * patch-zones.js — patch vygotskyZone in all meta.json files to match tier.
 *
 * Zone mapping (from zpdClassifier):
 *   tier 0        → beginner
 *   tier 1-2      → beginner-intermediate
 *   tier 3        → intermediate
 *   tier 4-5      → advanced
 *
 * Run: node scripts/patch-zones.js
 */

'use strict';

var path = require('path');
var fs = require('fs');

var contentRoot = path.join(__dirname, '..', '..', 'content', 'modules');

var ZPD_BY_TIER = {
  0: 'beginner',
  1: 'beginner-intermediate',
  2: 'beginner-intermediate',
  3: 'intermediate',
  4: 'advanced',
  5: 'advanced',
};

var ZPD_MIN = {
  beginner: 0,
  'beginner-intermediate': 1,
  intermediate: 2,
  advanced: 3,
};

var ZPD_MAX = {
  beginner: 1,
  'beginner-intermediate': 3,
  intermediate: 4,
  advanced: 5,
};

function patchFile(filePath) {
  var content = fs.readFileSync(filePath, 'utf8');
  var meta = JSON.parse(content);

  var tier = Number(meta.tier);
  if (isNaN(tier)) {
    console.warn('  [SKIP] ' + meta.moduleId + ' — missing tier');
    return;
  }

  // vygotskyZone might already be an object {min,max} — check if canonical
  var currentZone = meta.vygotskyZone;
  var currentMin = typeof currentZone === 'object' ? currentZone.min : currentZone;
  var canonical = ZPD_BY_TIER[tier] || 'beginner-intermediate';
  var canonicalMin = ZPD_MIN[canonical];
  var canonicalMax = ZPD_MAX[canonical];

  if (currentMin === canonicalMin) {
    console.log('  [OK]   ' + meta.moduleId + ' tier=' + tier + ' zone=ok');
    return;
  }

  // Patch
  meta.vygotskyZone = { min: canonicalMin, max: canonicalMax };
  fs.writeFileSync(filePath, JSON.stringify(meta, null, 2) + '\n');
  console.log('  [PATCH] ' + meta.moduleId + ' tier=' + tier + ' -> ' + canonical);
}

function walkDir(dir) {
  var results = [];
  var entries = fs.readdirSync(dir, { withFileTypes: true });
  for (var i = 0; i < entries.length; i++) {
    var e = entries[i];
    var full = path.join(dir, e.name);
    if (e.isDirectory()) {
      results = results.concat(walkDir(full));
    } else if (e.name === 'meta.json') {
      results.push(full);
    }
  }
  return results;
}

var files = walkDir(contentRoot);
console.log('Patching vygotskyZone in ' + files.length + ' meta.json files...');

for (var j = 0; j < files.length; j++) {
  patchFile(files[j]);
}

console.log('\nDone.');