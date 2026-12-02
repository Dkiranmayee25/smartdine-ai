import fs from 'node:fs';
import path from 'node:path';

const LOCALES_DIR = path.resolve(process.cwd(), 'src/locales');
const EN_PATH = path.join(LOCALES_DIR, 'en.json');
const TARGET_LANGS = ['hi', 'kn', 'te', 'ta'];

function flattenKeys(obj: any, prefix = ''): string[] {
  let keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys = keys.concat(flattenKeys(v, fullKey));
    } else {
      keys.push(fullKey);
    }
  }
  return keys;
}

function getNestedValue(obj: any, keyPath: string): any {
  const parts = keyPath.split('.');
  let curr = obj;
  for (const p of parts) {
    if (curr === undefined || curr === null) return undefined;
    curr = curr[p];
  }
  return curr;
}

function runI18nCheck() {
  console.log('======================================================');
  console.log('  SmartDine AI: i18n Translation Integrity Check      ');
  console.log('======================================================\n');

  if (!fs.existsSync(EN_PATH)) {
    console.error(`✕ en.json not found at ${EN_PATH}`);
    process.exit(1);
  }

  const enData = JSON.parse(fs.readFileSync(EN_PATH, 'utf-8'));
  const enKeys = flattenKeys(enData);
  console.log(`Found ${enKeys.length} total translation keys in en.json\n`);

  let totalMissing = 0;

  for (const lang of TARGET_LANGS) {
    const filePath = path.join(LOCALES_DIR, `${lang}.json`);
    if (!fs.existsSync(filePath)) {
      console.error(`✕ Missing locale file: ${lang}.json`);
      totalMissing++;
      continue;
    }

    const langData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const missingKeys: string[] = [];

    for (const key of enKeys) {
      const val = getNestedValue(langData, key);
      if (val === undefined || val === null || (typeof val === 'string' && val.trim() === '')) {
        missingKeys.push(key);
      }
    }

    if (missingKeys.length > 0) {
      console.error(`✕ ${lang}.json is missing ${missingKeys.length} keys:`);
      for (const mk of missingKeys) {
        console.error(`    - ${mk}`);
      }
      totalMissing += missingKeys.length;
    } else {
      console.log(`✓ ${lang}.json: All ${enKeys.length} keys present and translated (100%)`);
    }
  }

  console.log('\n======================================================');
  if (totalMissing > 0) {
    console.error(`FAILED: ${totalMissing} total missing translation keys.`);
    process.exit(1);
  } else {
    console.log(`PASSED: All locales fully in sync with en.json!`);
    console.log('======================================================\n');
  }
}

runI18nCheck();
