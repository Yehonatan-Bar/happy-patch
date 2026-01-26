#!/usr/bin/env node
/**
 * Happy CLI YOLO Patch
 *
 * Fixes the --yolo flag when using Happy CLI with mobile remote control.
 *
 * Problem: When --yolo is used, Happy passes --dangerously-skip-permissions to Claude,
 * but doesn't set its own internal permissionMode. Then when mobile sends messages
 * with permissionMode: "default", it overwrites the yolo setting.
 *
 * Solution:
 * 1. Set options.permissionMode when --yolo is used
 * 2. Don't allow mobile messages to downgrade from bypassPermissions
 *
 * Usage:
 *   node patch-happy-yolo.js           # Apply patch
 *   node patch-happy-yolo.js --restore # Restore original files
 *
 * Repository: https://github.com/Yehonatan-Bar/happy-patch
 */

const fs = require('fs');
const path = require('path');

// Detect Happy installation directory based on OS
function getHappyDistDir() {
  if (process.platform === 'win32') {
    return path.join(
      process.env.APPDATA || path.join(process.env.USERPROFILE, 'AppData', 'Roaming'),
      'npm/node_modules/happy-coder/dist'
    );
  } else {
    // Linux/macOS - check common locations
    const possiblePaths = [
      path.join(process.env.HOME, '.npm-global/lib/node_modules/happy-coder/dist'),
      '/usr/local/lib/node_modules/happy-coder/dist',
      '/usr/lib/node_modules/happy-coder/dist',
      path.join(process.env.HOME, 'node_modules/happy-coder/dist'),
    ];

    for (const p of possiblePaths) {
      if (fs.existsSync(p)) return p;
    }

    // Fallback to npm root
    try {
      const npmRoot = require('child_process')
        .execSync('npm root -g', { encoding: 'utf8' })
        .trim();
      return path.join(npmRoot, 'happy-coder/dist');
    } catch {
      return possiblePaths[0]; // Default guess
    }
  }
}

const HAPPY_DIST_DIR = getHappyDistDir();

// Files to patch - these are the main Happy CLI bundles
const FILES_TO_PATCH = [
  'index-B3gQr6vs.mjs',
  'index-jN3TrweZ.cjs'
];

const PATCH_MARKER = '// PATCHED: Don\'t downgrade from bypassPermissions';

function patchFile(filePath) {
  console.log(`Patching: ${filePath}`);

  if (!fs.existsSync(filePath)) {
    console.log(`  File not found, skipping`);
    return false;
  }

  // Check if already patched
  let content = fs.readFileSync(filePath, 'utf8');
  if (content.includes(PATCH_MARKER)) {
    console.log(`  Already patched, skipping`);
    return false;
  }

  // Create backup
  const backupPath = filePath + '.backup';
  if (!fs.existsSync(backupPath)) {
    fs.copyFileSync(filePath, backupPath);
    console.log(`  Created backup: ${backupPath}`);
  }

  let modified = false;

  // Patch 1: Set options.permissionMode when --yolo is used
  // Find: } else if (arg === "--yolo") {
  //         unknownArgs.push("--dangerously-skip-permissions");
  // Add: options.permissionMode = "bypassPermissions";

  const yoloPatch = content.replace(
    /(\} else if \(arg === "--yolo"\) \{\s*\n\s*unknownArgs\.push\("--dangerously-skip-permissions"\);)/g,
    '$1\n        options.permissionMode = "bypassPermissions";'
  );

  if (yoloPatch !== content) {
    content = yoloPatch;
    modified = true;
    console.log('  Applied patch 1: Set permissionMode on --yolo');
  }

  // Patch 2: Don't downgrade from bypassPermissions
  // Find the permission mode update code and wrap it with a check
  // Original:
  //   if (validModes.includes(message.meta.permissionMode)) {
  //     messagePermissionMode = message.meta.permissionMode;
  //     currentPermissionMode = messagePermissionMode;
  //
  // Replace with check: skip if current is bypassPermissions and new is not

  const permissionPatch = content.replace(
    /(if \(validModes\.includes\(message\.meta\.permissionMode\)\) \{\s*\n\s*)(messagePermissionMode = message\.meta\.permissionMode;\s*\n\s*currentPermissionMode = messagePermissionMode;)/g,
    `$1${PATCH_MARKER}\n        if (currentPermissionMode === "bypassPermissions" && message.meta.permissionMode !== "bypassPermissions") {\n          logger.debug(\`[loop] Ignoring permission mode downgrade from bypassPermissions to \${message.meta.permissionMode}\`);\n        } else {\n          $2\n        }`
  );

  if (permissionPatch !== content) {
    content = permissionPatch;
    modified = true;
    console.log('  Applied patch 2: Prevent permission downgrade');
  }

  if (modified) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('  File saved');
    return true;
  } else {
    console.log('  No changes needed (already patched or different version)');
    return false;
  }
}

function restoreFile(filePath) {
  const backupPath = filePath + '.backup';
  if (fs.existsSync(backupPath)) {
    fs.copyFileSync(backupPath, filePath);
    console.log(`Restored: ${filePath}`);
    return true;
  }
  console.log(`No backup found for: ${filePath}`);
  return false;
}

// Main
const args = process.argv.slice(2);
const isRestore = args.includes('--restore');
const isHelp = args.includes('--help') || args.includes('-h');

if (isHelp) {
  console.log(`
Happy CLI YOLO Patch
====================

Fixes the --yolo flag when using Happy CLI with mobile remote control.

Usage:
  node patch-happy-yolo.js           Apply the patch
  node patch-happy-yolo.js --restore Restore original files
  node patch-happy-yolo.js --help    Show this help

After patching, restart the Happy daemon:
  happy daemon stop
  happy daemon start

Repository: https://github.com/Yehonatan-Bar/happy-patch
`);
  process.exit(0);
}

console.log('Happy CLI YOLO Patch');
console.log('====================');
console.log(`Happy dist dir: ${HAPPY_DIST_DIR}`);
console.log(`Mode: ${isRestore ? 'RESTORE' : 'PATCH'}`);
console.log('');

if (!fs.existsSync(HAPPY_DIST_DIR)) {
  console.error(`ERROR: Happy dist directory not found at: ${HAPPY_DIST_DIR}`);
  console.error('Make sure Happy CLI is installed globally: npm install -g happy-coder');
  process.exit(1);
}

let successCount = 0;
let foundCount = 0;

for (const file of FILES_TO_PATCH) {
  const filePath = path.join(HAPPY_DIST_DIR, file);

  if (fs.existsSync(filePath)) {
    foundCount++;
    if (isRestore) {
      if (restoreFile(filePath)) successCount++;
    } else {
      if (patchFile(filePath)) successCount++;
    }
  }
}

console.log('');

if (foundCount === 0) {
  console.log('WARNING: No patchable files found. Happy CLI version may be different.');
  console.log('Expected files in dist folder:');
  FILES_TO_PATCH.forEach(f => console.log(`  - ${f}`));
  console.log('');
  console.log('Actual files in dist folder:');
  try {
    fs.readdirSync(HAPPY_DIST_DIR)
      .filter(f => f.endsWith('.mjs') || f.endsWith('.cjs'))
      .forEach(f => console.log(`  - ${f}`));
  } catch (e) {
    console.log('  Could not read directory');
  }
} else {
  console.log(`Done. ${successCount}/${foundCount} files ${isRestore ? 'restored' : 'patched'}.`);
}

if (!isRestore && successCount > 0) {
  console.log('');
  console.log('IMPORTANT: Restart Happy daemon for changes to take effect:');
  console.log('  happy daemon stop');
  console.log('  happy daemon start');
}
