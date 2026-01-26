#!/usr/bin/env node
/**
 * Quick check and patch for Happy CLI YOLO fix
 * Called by happy-yolo wrapper before running happy
 *
 * Silently checks if patch is applied, applies if needed.
 * Use patch-happy-yolo.js for verbose output and --restore option.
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
    const possiblePaths = [
      path.join(process.env.HOME, '.npm-global/lib/node_modules/happy-coder/dist'),
      '/usr/local/lib/node_modules/happy-coder/dist',
      '/usr/lib/node_modules/happy-coder/dist',
      path.join(process.env.HOME, 'node_modules/happy-coder/dist'),
    ];

    for (const p of possiblePaths) {
      if (fs.existsSync(p)) return p;
    }

    try {
      const npmRoot = require('child_process')
        .execSync('npm root -g', { encoding: 'utf8' })
        .trim();
      return path.join(npmRoot, 'happy-coder/dist');
    } catch {
      return possiblePaths[0];
    }
  }
}

const HAPPY_DIST_DIR = getHappyDistDir();
const PATCH_MARKER = '// PATCHED: Don\'t downgrade from bypassPermissions';

const FILES_TO_PATCH = [
  'index-B3gQr6vs.mjs',
  'index-jN3TrweZ.cjs'
];

function needsPatching(filePath) {
  if (!fs.existsSync(filePath)) return false;
  const content = fs.readFileSync(filePath, 'utf8');
  return !content.includes(PATCH_MARKER);
}

function patchFile(filePath) {
  if (!fs.existsSync(filePath)) return false;

  // Create backup
  const backupPath = filePath + '.backup';
  if (!fs.existsSync(backupPath)) {
    fs.copyFileSync(filePath, backupPath);
  }

  let content = fs.readFileSync(filePath, 'utf8');

  // Patch 1: Set options.permissionMode when --yolo is used
  content = content.replace(
    /(\} else if \(arg === "--yolo"\) \{\s*\n\s*unknownArgs\.push\("--dangerously-skip-permissions"\);)(?!\s*\n\s*options\.permissionMode)/g,
    '$1\n        options.permissionMode = "bypassPermissions";'
  );

  // Patch 2: Don't downgrade from bypassPermissions
  content = content.replace(
    /(if \(validModes\.includes\(message\.meta\.permissionMode\)\) \{\s*\n\s*)(messagePermissionMode = message\.meta\.permissionMode;\s*\n\s*currentPermissionMode = messagePermissionMode;)/g,
    `$1${PATCH_MARKER}\n        if (currentPermissionMode === "bypassPermissions" && message.meta.permissionMode !== "bypassPermissions") {\n          logger.debug(\`[loop] Ignoring permission mode downgrade from bypassPermissions to \${message.meta.permissionMode}\`);\n        } else {\n          $2\n        }`
  );

  fs.writeFileSync(filePath, content, 'utf8');
  return true;
}

// Main - silent operation
let patchedAny = false;

for (const file of FILES_TO_PATCH) {
  const filePath = path.join(HAPPY_DIST_DIR, file);
  if (needsPatching(filePath)) {
    patchFile(filePath);
    patchedAny = true;
  }
}

if (patchedAny) {
  console.log('[happy-yolo] Auto-patched Happy CLI for YOLO support');
}
