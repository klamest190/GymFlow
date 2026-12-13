// The release gate: run before Xcode → Archive, after the RevenueCat key is in the env file.
//
//   npm run check:release
//
// It checks what App Review would trip over first and what this repo can see: the store key the
// paywall needs (without it the paywall answers "purchases are not available", which reviewers
// reject as an incomplete app), no secret key in the bundle, no address placeholder in the legal
// pages the paywall links to, and app icons without an alpha channel (App Store Connect refuses
// those at upload). Added 12.12.2026, the same script in Vitae, SentiaFlow and GymFlow.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ipadState } from './ipad.mjs';

/** This app's legal texts, and what an unfilled address looks like in them. */
const CONFIG = {
  legal: [
    { file: 'public/privacy.html', placeholder: /class="todo"|\[(STRASSE|PLZ|STREET|POSTCODE)/ },
    { file: 'public/terms.html', placeholder: /class="todo"|\[(STRASSE|PLZ|STREET|POSTCODE)/ },
  ],
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Vite's order: `.env.local` overrides `.env`. */
function readEnv() {
  const env = {};
  for (const name of ['.env', '.env.local']) {
    const file = join(root, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (match) env[match[1]] = match[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}

/** PNG colour type from the IHDR chunk: 4 and 6 carry an alpha channel. */
function pngInfo(file) {
  const bytes = readFileSync(file);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), alpha: bytes[25] === 4 || bytes[25] === 6 };
}

const results = [];
const check = (ok, label, hint) => results.push({ ok, label, hint });

const env = readEnv();
const iosKey = env.VITE_REVENUECAT_IOS_KEY ?? '';
check(iosKey.startsWith('appl_'), 'RevenueCat iOS key (VITE_REVENUECAT_IOS_KEY)',
  iosKey ? 'must be the public Apple key, starting with appl_' : 'empty — without it the paywall says "not available", a sure rejection');
const secret = Object.entries(env).find(([key, value]) => key.startsWith('VITE_') && value.startsWith('sk_'));
check(!secret, 'No secret key in the bundle', secret && `${secret[0]} holds an sk_ key: every VITE_ value ships to the device`);

for (const { file, placeholder } of CONFIG.legal) {
  const text = existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : '';
  check(text !== '' && !placeholder.test(text), `Legal page complete: ${file}`, text ? 'still has a placeholder' : 'file missing');
}

const iconDir = join(root, 'ios/App/App/Assets.xcassets/AppIcon.appiconset');
for (const name of readdirSync(iconDir).filter((f) => f.endsWith('.png'))) {
  const { width, height, alpha } = pngInfo(join(iconDir, name));
  check(!alpha && width === 1024 && height === 1024, `App icon ${name}`, alpha ? 'has an alpha channel — App Store Connect refuses the upload' : `${width}×${height}, must be 1024×1024`);
}

// Google never alone: App Store guideline 4.8 wants Sign in with Apple next to any third-party login.
const providers = (env.VITE_SIGN_IN_PROVIDERS ?? '').split(',').map((p) => p.trim()).filter(Boolean);
check(!providers.includes('google') || providers.includes('apple'), 'Sign in with Apple next to Google (guideline 4.8)',
  'VITE_SIGN_IN_PROVIDERS has google without apple — a sure rejection');
if (env.VITE_NATIVE_SIGN_IN === '1') {
  check(existsSync(join(root, 'ios/App/App/GoogleService-Info.plist')), 'GoogleService-Info.plist for the native sign-in',
    'VITE_NATIVE_SIGN_IN=1 without the plist: the native plugin crashes the app at launch');
}

// 1.0 ships iPhone only (2026-12-11); the iPad build is for trying it out (scripts/ipad.mjs).
const ipad = ipadState();
const ipadMeant = process.env.IPAD_RELEASE === '1';
check(ipad === 'off' || (ipad === 'on' && ipadMeant), `iPad support: ${ipad}`,
  ipad === 'mixed' ? 'the targets disagree — npm run ipad:off' : 'switch it off with npm run ipad:off, or ship it on purpose with IPAD_RELEASE=1 (13" iPad screenshots, iPad test)');

for (const { ok, label, hint } of results) console.log(`${ok ? '✔' : '✘'} ${label}${ok ? '' : ` — ${hint}`}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} to fix before archiving for the App Store.` : '\nReady to archive for the App Store.');
process.exit(failed ? 1 : 0);
