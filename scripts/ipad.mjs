// The iPad switch: whether the iOS app is built for iPhone only or for iPhone and iPad.
//
//   npm run ipad:on       iPhone and iPad (TARGETED_DEVICE_FAMILY = "1,2")
//   npm run ipad:off      iPhone only    (TARGETED_DEVICE_FAMILY = 1)
//   npm run ipad:status
//
// On, Xcode builds a real iPad app — the web layout takes the whole screen, with the sidebar in
// landscape — to try on an iPad or in the iPad simulator. Off, iPads run the app as an enlarged
// iPhone app. 1.0 ships iPhone only (decided 2026-12-11): an iPad build means 13" screenshots and
// App Review on an iPad as well, and once a version with iPad support is out, later versions can
// no longer drop it. So `npm run check:release` fails while the switch is on, unless
// IPAD_RELEASE=1 says the iPad is meant to ship. Added 2026-12-13, the same script in Vitae,
// SentiaFlow and GymFlow.
//
// Every target is switched (the app and, in SentiaFlow, its widget): an extension must not
// support fewer devices than the app that carries it.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PROJECT = join(root, 'ios/App/App.xcodeproj/project.pbxproj');

const IPHONE = 'TARGETED_DEVICE_FAMILY = 1;';
const BOTH = 'TARGETED_DEVICE_FAMILY = "1,2";';

/** 'on', 'off', or 'mixed' when the targets disagree (an edit in Xcode by hand). */
export function ipadState() {
  const text = readFileSync(PROJECT, 'utf8');
  const iphone = text.split(IPHONE).length - 1;
  const both = text.split(BOTH).length - 1;
  if (both && !iphone) return 'on';
  if (iphone && !both) return 'off';
  return 'mixed';
}

function set(on) {
  const text = readFileSync(PROJECT, 'utf8');
  const next = on ? text.replaceAll(IPHONE, BOTH) : text.replaceAll(BOTH, IPHONE);
  if (next !== text) writeFileSync(PROJECT, next);
}

const LABEL = { on: 'iPhone and iPad', off: 'iPhone only', mixed: 'mixed — the targets disagree; run ipad:on or ipad:off' };

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const command = process.argv[2];
  if (command === 'on' || command === 'off') set(command === 'on');
  else if (command !== 'status') {
    console.error('usage: node scripts/ipad.mjs on|off|status');
    process.exit(1);
  }
  console.log(`iOS app: ${LABEL[ipadState()]}`);
  if (command === 'on') console.log('Before archiving for the App Store: npm run ipad:off (or ship it with IPAD_RELEASE=1, iPad screenshots and an iPad test).');
}
