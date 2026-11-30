#!/usr/bin/env node
/**
 * Prepare a local personal-team iPhone preview without altering the shared release config.
 * Usage: node scripts/prepare-ios-personal-team.mjs
 * Only removes Associated Domains from this checkout's local entitlements plist.
 * Never commit App.entitlements after running this utility.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

if (process.platform !== 'darwin') {
  console.error('This command runs on macOS only. Nothing was changed.');
  process.exit(1);
}
const root = process.cwd();
const plist = join(root, 'ios/App/App/App.entitlements');
const project = join(root, 'ios/App/App.xcodeproj/project.pbxproj');
if (!existsSync(plist) || !existsSync(project)) {
  console.error('Run from the gallaspy-website project directory. Nothing was changed.');
  process.exit(1);
}
const xcode = readFileSync(project, 'utf8');
if (!xcode.includes('PRODUCT_BUNDLE_IDENTIFIER = com.thegallaspy.app;')) {
  console.error('Unexpected iOS project identifier. Nothing was changed.');
  process.exit(1);
}

const key = ':com.apple.developer.associated-domains';
const buddy = '/usr/libexec/PlistBuddy';
function plistCommand(command) {
  return execFileSync(buddy, ['-c', command, plist], {encoding: 'utf8'});
}
try {
  execFileSync('/usr/bin/plutil', ['-lint', plist], {stdio: 'pipe'});
  const current = (() => {
    try { return plistCommand('Print ' + key); } catch { return null; }
  })();
  if (current === null) {
    console.log('READY: No Associated Domains entitlement in this local checkout.');
    console.log('Release branch remains unchanged. Keep local signing changes uncommitted.');
    process.exit(0);
  }
  if (!current.includes('applinks:thegallaspy.com')) {
    console.error('Unexpected Associated Domains content; refusing to change it.');
    process.exit(1);
  }
  const backupDir = mkdtempSync(join(tmpdir(), 'gallaspy-entitlements-backup-'));
  const backup = join(backupDir, 'App.entitlements');
  copyFileSync(plist, backup);
  plistCommand('Delete ' + key);
  execFileSync('/usr/bin/plutil', ['-lint', plist], {stdio: 'pipe'});
  console.log('READY: Associated Domains disabled in local iPhone development entitlements.');
  console.log('Backup: ' + backup);
  console.log('Keep ios/App/App/App.entitlements uncommitted. Paid-team release entitlements are preserved on GitHub.');
  console.log('Next: open Xcode, use the Personal Team, select your connected iPhone, and press Command+R.');
} catch (error) {
  console.error('Could not prepare the local preview: ' + (error?.message || error));
  process.exit(1);
}
