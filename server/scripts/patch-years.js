/**
 * patch-years.js — normalize all year strings to integer years in meta.json files.
 *
 * Mappings:
 *   'c.1320'          → 1320
 *   'c. 350 BCE'      → 350
 *   '17th century'    → 1650  (midpoint)
 *   '196 BCE'         → 196
 *   'c.450 BCE'       → 450
 *   'c.500 BCE'       → 500
 *
 * Run: node scripts/patch-years.js
 */

'use strict';

var path = require('path');
var fs = require('fs');

var CONTENT_ROOT = path.join(__dirname, '..', '..', 'content', 'modules');

var YEAR_MAP = {
  'c.1320':        1320,
  'c. 350 BCE':    350,
  'c. 450 BCE':    450,
  'c. 500 BCE':    500,
  '17th century':  1650,
  '196 BCE':       196,
};

var BIB_YEAR_MAP = {
  'c.1320':        1320,
  'c.450 BCE':     450,
  'c.500 BCE':     500,
  '17th century':  1650,
  'c.350 BCE':     350,
};

function patchMeta(filePath) {
  var content = fs.readFileSync(filePath, 'utf8');
  var meta = JSON.parse(content);
  var changed = false;

  // meta.json philosophyAnchor.year
  if (typeof meta.philosophyAnchor === 'object' && meta.philosophyAnchor.year !== undefined) {
    var y = meta.philosophyAnchor.year;
    if (typeof y === 'string' && YEAR_MAP[y] !== undefined) {
      meta.philosophyAnchor.year = YEAR_MAP[y];
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(filePath, JSON.stringify(meta, null, 2) + '\n');
    console.log('  [PATCH] ' + meta.moduleId + ': year -> ' + meta.philosophyAnchor.year);
  } else {
    console.log('  [OK]    ' + (meta.moduleId || filePath));
  }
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

// Patch bibliography.json years
var bibFile = path.join(__dirname, '..', '..', 'content', 'bibliography.json');
if (fs.existsSync(bibFile)) {
  var bib = JSON.parse(fs.readFileSync(bibFile, 'utf8'));
  var bibChanged = false;
  for (var i = 0; i < bib.length; i++) {
    var y = bib[i].year;
    if (typeof y === 'string' && BIB_YEAR_MAP[y] !== undefined) {
      bib[i].year = BIB_YEAR_MAP[y];
      bibChanged = true;
    }
  }
  if (bibChanged) {
    fs.writeFileSync(bibFile, JSON.stringify(bib, null, 2) + '\n');
    console.log('[BIB] Patched bibliography.json years to integers');
  }
}

// Patch meta.json files
var files = walkDir(CONTENT_ROOT);
console.log('Patching years in ' + files.length + ' meta.json files...');
for (var j = 0; j < files.length; j++) {
  patchMeta(files[j]);
}
console.log('\nDone.');