// seed.js - reads every content/modules/*/meta.json and upserts into the Module collection
// Run:  node scripts/seed.js
// Expects: MONGO_URI in server/.env (or environment)
// Upsert key: moduleId (the directory name)

'use strict';

require('dotenv').config();
require('../config/env');

var fs = require('fs');
var path = require('path');

var mongoUri = process.env.MONGO_URI;

// helpers

function walkDir(dir, filter) {
  var results = [];
  var entries = fs.readdirSync(dir, { withFileTypes: true });
  for (var i = 0; i < entries.length; i++) {
    var entry = entries[i];
    var full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(walkDir(full, filter));
    } else if (filter(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function loadJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error('  [WARN] Could not parse ' + filePath + ': ' + err.message);
    return null;
  }
}

// seed logic

async function seed() {
  var mongoose = require('mongoose');

  console.log('[db] connecting to ' + mongoUri + ' ...');
  await mongoose.connect(mongoUri);
  console.log('[db] connected');

  var Module = require('../models/Module');

  var contentRoot = path.join(__dirname, '..', '..', 'content', 'modules');

  if (!fs.existsSync(contentRoot)) {
    console.error('[ERROR] content/modules directory not found at: ' + contentRoot);
    await mongoose.disconnect();
    process.exit(1);
  }

  var metaFiles = walkDir(contentRoot, function(f) { return f === 'meta.json'; });

  if (metaFiles.length === 0) {
    console.log('[seed] No meta.json files found - nothing to do.');
    await mongoose.disconnect();
    return;
  }

  console.log('[seed] Found ' + metaFiles.length + ' meta.json file(s)');

  var inserted = 0, updated = 0, errored = 0;

  for (var j = 0; j < metaFiles.length; j++) {
    var filePath = metaFiles[j];
    var meta = loadJson(filePath);
    if (!meta) { errored++; continue; }

    var moduleId = meta.moduleId;
    if (!moduleId) {
      console.warn('  [WARN] ' + filePath + ' is missing moduleId - skipping');
      errored++;
      continue;
    }

    var beforeCount = await Module.countDocuments({ moduleId: moduleId });

    var doc = {
      moduleId: meta.moduleId,
      tier: meta.tier,
      title: meta.title,
      philosophyAnchor: meta.philosophyAnchor,
      bloomLevels: meta.bloomLevels,
      vygotskyZone: meta.vygotskyZone,
      prerequisiteModules: meta.prerequisiteModules,
      estimatedDurationMinutes: meta.estimatedDurationMinutes,
      spacedReviewTriggerDays: meta.spacedReviewTriggerDays,
      themeVariants: meta.themeVariants,
      socraticQuestions: meta.socraticQuestions,
      governanceStatus: meta.governanceStatus || 'published',
    };

    try {
      await Module.updateOne(
        { moduleId: moduleId },
        { $set: doc },
        { upsert: true }
      );

      var afterCount = await Module.countDocuments({ moduleId: moduleId });

      if (beforeCount === 0) {
        console.log('  [INSERT] ' + moduleId);
        inserted++;
      } else {
        console.log('  [UPDATE] ' + moduleId);
        updated++;
      }
    } catch (err) {
      console.error('  [ERROR] ' + moduleId + ': ' + err.message);
      errored++;
    }
  }

  console.log('\n[seed] Done. inserted=' + inserted + ' updated=' + updated + ' errored=' + errored);

  await mongoose.disconnect();
  console.log('[db] disconnected');
}

seed().catch(function(err) {
  console.error('[seed] Fatal error:', err);
  process.exit(1);
});