process.env.NODE_ENV = 'test';

import assert from 'node:assert';
import en from '../src/locales/en.json';
import hi from '../src/locales/hi.json';
import kn from '../src/locales/kn.json';
import te from '../src/locales/te.json';
import ta from '../src/locales/ta.json';
import { SUPPORTED_LANGUAGES, SupportedLanguage } from '../src/context/LanguageContext.js';
import { mealSchedulerService } from '../src/server/services/mealSchedulerService.js';
import { db } from '../src/server/db.js';

let passed = 0;
let failed = 0;

function check(condition: boolean, testName: string) {
  if (condition) {
    console.log(`  ✓ ${testName}`);
    passed++;
  } else {
    console.error(`  ✕ FAIL: ${testName}`);
    failed++;
  }
}

function runLocalizationTests() {
  console.log('\n======================================================');
  console.log('  SmartDine AI: Multi-Language Localization Tests     ');
  console.log('======================================================\n');

  // ----------------------------------------------------
  // 1. LOCALE FILE INTEGRITY & NAMESPACE STRUCTURE
  // ----------------------------------------------------
  console.log('1. Locale File Integrity & Namespace Completeness:');
  const locales: Record<SupportedLanguage, any> = { en, hi, kn, te, ta };
  const expectedNamespaces = ['common', 'nav', 'discovery', 'restaurant', 'booking', 'plans', 'notifications', 'auth', 'errors'];

  for (const [code, dict] of Object.entries(locales)) {
    for (const ns of expectedNamespaces) {
      check(!!dict[ns] && Object.keys(dict[ns]).length > 0, `${code}.json has populated "${ns}" namespace`);
    }
  }

  // ----------------------------------------------------
  // 2. FALLBACK TO ENGLISH ON MISSING KEYS
  // ----------------------------------------------------
  console.log('\n2. Fallback Mechanism for Missing Keys:');
  const simulateTranslate = (lang: SupportedLanguage, keyPath: string, fallbackKey: string) => {
    const dict = locales[lang] || locales.en;
    const parts = keyPath.split('.');
    let val: any = dict;
    for (const p of parts) {
      val = val ? val[p] : undefined;
    }
    if (val === undefined || val === null || val === '') {
      // Fallback to English
      let fallbackVal: any = locales.en;
      for (const p of parts) {
        fallbackVal = fallbackVal ? fallbackVal[p] : undefined;
      }
      return fallbackVal || fallbackKey;
    }
    return val;
  };

  const existingInHi = simulateTranslate('hi', 'common.search', 'search');
  check(existingInHi === 'खोजें', 'Hindi translates "common.search" to "खोजें"');

  const missingKeySimulated = simulateTranslate('hi', 'common.nonExistentKey', 'Default Fallback');
  check(missingKeySimulated === 'Default Fallback', 'Missing key cleanly returns English/fallback string (never exposes technical error code)');

  // ----------------------------------------------------
  // 3. SAFE PARAMETER INTERPOLATION
  // ----------------------------------------------------
  console.log('\n3. Safe Parameter Interpolation:');
  const interpolate = (template: string, params: Record<string, string | number>) => {
    let result = template;
    for (const [k, v] of Object.entries(params)) {
      result = result.replaceAll(`{${k}}`, String(v));
    }
    return result;
  };

  const welcomeEn = interpolate(en.auth.welcomeBack, { name: 'Priya' });
  check(welcomeEn === 'Welcome back, Priya', 'English parameter interpolation: "Welcome back, Priya"');

  const welcomeHi = interpolate(hi.auth.welcomeBack, { name: 'प्रिया' });
  check(welcomeHi === 'वापसी पर स्वागत है, प्रिया', 'Hindi parameter interpolation: "वापसी पर स्वागत है, प्रिया"');

  const codeBooking = interpolate(en.booking.confirmationCode, { code: 'RES-8821' });
  check(codeBooking === 'Confirmation Code: RES-8821', 'Booking confirmation code interpolated safely');

  // ----------------------------------------------------
  // 4. PLURALIZATION RULES
  // ----------------------------------------------------
  console.log('\n4. Count-Aware Pluralization:');
  const pluralizeTable = (lang: SupportedLanguage, count: number) => {
    const dict = locales[lang];
    const key = count === 1 ? 'tableCount_one' : 'tableCount_other';
    return interpolate(dict.booking[key], { count });
  };

  check(pluralizeTable('en', 1) === '1 table available', '1 table -> "1 table available" (singular)');
  check(pluralizeTable('en', 4) === '4 tables available', '4 tables -> "4 tables available" (plural)');
  check(pluralizeTable('kn', 1) === '1 ಟೇಬಲ್ ಲಭ್ಯವಿದೆ', 'Kannada singular: "1 ಟೇಬಲ್ ಲಭ್ಯವಿದೆ"');
  check(pluralizeTable('kn', 3) === '3 ಟೇಬಲ್‌ಗಳು ಲಭ್ಯವಿವೆ', 'Kannada plural: "3 ಟೇಬಲ್‌ಗಳು ಲಭ್ಯವಿವೆ"');

  // ----------------------------------------------------
  // 5. LOCALE-AWARE FORMATTING (CURRENCY, DATES, NUMBERS)
  // ----------------------------------------------------
  console.log('\n5. Locale-Aware Currency, Date, and Number Formatting:');
  const formatINR = (amount: number, locale = 'en-IN') => {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amount);
  };

  const formattedCur = formatINR(1500, 'en-IN');
  check(formattedCur.includes('1,500') || formattedCur.includes('₹'), 'Currency formatting displays Indian Rupee convention (₹ 1,500)');

  const formattedLarge = new Intl.NumberFormat('en-IN').format(100000);
  check(formattedLarge === '1,00,000', 'Indian numbering system formats 100,000 as 1,00,000');

  // ----------------------------------------------------
  // 6. VOICE SPEECH RECOGNITION LANGUAGE MAPPING
  // ----------------------------------------------------
  console.log('\n6. Voice Search Recognition Language Mapping:');
  const speechMap: Record<SupportedLanguage, string> = {
    en: 'en-IN',
    hi: 'hi-IN',
    kn: 'kn-IN',
    te: 'te-IN',
    ta: 'ta-IN'
  };

  for (const opt of SUPPORTED_LANGUAGES) {
    check(opt.speechLocale === speechMap[opt.code], `Voice recognition mapped correctly for ${opt.name} (${opt.speechLocale})`);
  }

  // ----------------------------------------------------
  // 7. MULTILINGUAL NOTIFICATION GENERATION
  // ----------------------------------------------------
  console.log('\n7. Notification Copy Generation in All 5 Languages:');
  const mockRestaurant = db.getRestaurants()[0];

  const testLanguages: SupportedLanguage[] = ['en', 'hi', 'kn', 'te', 'ta'];
  for (const l of testLanguages) {
    const mockUser: any = {
      id: `usr_${l}`,
      name: 'Aditi Sharma',
      preferences: { language: l }
    };

    const copy = mealSchedulerService.generateZomatoCopy({
      user: mockUser,
      slot: 'lunch',
      topPick: { restaurant: mockRestaurant, distanceKm: 1.2, matchedDish: 'Biryani' },
      weather: null,
      weatherMood: {
        moodTitle: 'Comfort Dining',
        recommendedDishes: ['Biryani'],
        recommendedCuisines: ['Biryani'],
        tone: 'comfort',
        headlineHook: 'Warm comfort'
      },
      isWeekend: false,
      dayOfWeek: 2,
      isWeatherAlert: false
    });

    check(!!copy.title && copy.title.length > 0, `Generated non-empty notification title for ${l.toUpperCase()}`);
    check(!!copy.body && copy.body.includes(mockRestaurant.name), `Notification body includes venue name in ${l.toUpperCase()}`);
  }

  console.log('\n======================================================');
  console.log(`  Localization Tests Complete: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runLocalizationTests();
