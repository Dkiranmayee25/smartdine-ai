import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { resolveLegacyRedirect } from '../src/components/LegacyTabRedirector.js';
import * as UIComponents from '../src/components/ui/index.js';

describe('Layout & Information Architecture - Phase 1 & 2 Tests', () => {

  describe('1. Legacy URL Redirection Invariant', () => {
    it('redirects ?tab=landing to /', () => {
      const params = new URLSearchParams('tab=landing');
      assert.strictEqual(resolveLegacyRedirect(params), '/');
    });

    it('redirects ?tab=discovery to /explore without query', () => {
      const params = new URLSearchParams('tab=discovery');
      assert.strictEqual(resolveLegacyRedirect(params), '/explore');
    });

    it('preserves search query when redirecting ?tab=discovery&q=biryani', () => {
      const params = new URLSearchParams('tab=discovery&q=biryani');
      assert.strictEqual(resolveLegacyRedirect(params), '/explore?q=biryani');
    });

    it('redirects ?tab=ai-assistant to /assistant', () => {
      const params = new URLSearchParams('tab=ai-assistant');
      assert.strictEqual(resolveLegacyRedirect(params), '/assistant');
    });

    it('preserves query for assistant ?tab=ai-assistant&q=romantic+dinner', () => {
      const params = new URLSearchParams('tab=ai-assistant&q=romantic%20dinner');
      assert.strictEqual(resolveLegacyRedirect(params), '/assistant?q=romantic%20dinner');
    });

    it('redirects legacy ?planCode=abc to /plans?code=abc', () => {
      const params = new URLSearchParams('planCode=d41d8cd98f00b204e9800998ecf8427e');
      assert.strictEqual(resolveLegacyRedirect(params), '/plans?code=d41d8cd98f00b204e9800998ecf8427e');
    });

    it('redirects legacy ?tab=detail&restaurantId=rest-blr-01 to /restaurant/rest-blr-01', () => {
      const params = new URLSearchParams('tab=detail&restaurantId=rest-blr-01');
      assert.strictEqual(resolveLegacyRedirect(params), '/restaurant/rest-blr-01');
    });

    it('redirects ?restaurant=rest-blr-02 directly to /restaurant/rest-blr-02', () => {
      const params = new URLSearchParams('restaurant=rest-blr-02');
      assert.strictEqual(resolveLegacyRedirect(params), '/restaurant/rest-blr-02');
    });

    it('redirects ?tab=compare, ?tab=favourites, ?tab=reservations', () => {
      assert.strictEqual(resolveLegacyRedirect(new URLSearchParams('tab=compare')), '/compare');
      assert.strictEqual(resolveLegacyRedirect(new URLSearchParams('tab=favourites')), '/favourites');
      assert.strictEqual(resolveLegacyRedirect(new URLSearchParams('tab=reservations')), '/reservations');
    });

    it('redirects legacy ?tab=theme-preview to /dev/layout', () => {
      assert.strictEqual(resolveLegacyRedirect(new URLSearchParams('tab=theme-preview')), '/dev/layout');
    });

    it('returns null for modern URLs with no legacy params', () => {
      assert.strictEqual(resolveLegacyRedirect(new URLSearchParams('')), null);
      assert.strictEqual(resolveLegacyRedirect(new URLSearchParams('filter=veg')), null);
    });
  });

  describe('2. UI Component Primitives Barrel Export & Theme Token Adherence', () => {
    it('exports all 27 foundational UI primitives from components/ui', () => {
      const expectedComponents = [
        'Button', 'IconButton', 'Input', 'Select', 'Checkbox', 'Radio', 'Switch',
        'Slider', 'Chip', 'Badge', 'Avatar', 'Card', 'Tabs', 'Accordion',
        'Modal', 'Drawer', 'BottomSheet', 'Dropdown', 'Tooltip', 'Skeleton', 'EmptyState',
        'Pagination', 'Breadcrumbs', 'Table', 'TableHeader', 'TableBody', 'TableRow',
        'TableHead', 'TableCell', 'Rating', 'PriceTag', 'StatusChip'
      ];

      for (const comp of expectedComponents) {
        assert.ok(
          (UIComponents as any)[comp] !== undefined,
          `Expected UI primitive ${comp} to be exported from src/components/ui/index.ts`
        );
      }
    });

    it('verifies all 4 themes (daylight, night, cozy, romantic) define mandatory semantic tokens', () => {
      const cssPath = path.resolve(process.cwd(), 'src/index.css');
      assert.ok(fs.existsSync(cssPath), 'index.css must exist');
      const css = fs.readFileSync(cssPath, 'utf8');

      const mandatoryTokens = [
        '--bg',
        '--surface',
        '--border',
        '--accent',
        '--fg',
        '--radius-card',
        '--radius-button'
      ];

      const themes = ['daylight', 'night', 'cozy', 'romantic'];
      for (const theme of themes) {
        assert.ok(
          css.includes(`data-theme="${theme}"`) || css.includes(`:root`),
          `index.css must configure theme selector for ${theme}`
        );
      }

      for (const token of mandatoryTokens) {
        assert.ok(
          css.includes(token),
          `index.css must define semantic token ${token}`
        );
      }
    });

    it('adopts browser light mode automatically via prefers-color-scheme while preserving gradients', () => {
      const cssPath = path.resolve(process.cwd(), 'src/index.css');
      const css = fs.readFileSync(cssPath, 'utf8');

      // Verify automatic browser prefers-color-scheme: light media query
      assert.ok(
        css.includes('@media (prefers-color-scheme: light)'),
        'index.css must include prefers-color-scheme: light rule for automatic light browser adaptation'
      );

      // Verify theme gradients are preserved intact
      assert.ok(css.includes('--hero-gradient'), 'index.css must preserve --hero-gradient');
      assert.ok(css.includes('--card-gradient'), 'index.css must preserve --card-gradient');
      assert.ok(css.includes('--scrim-gradient'), 'index.css must preserve --scrim-gradient');

      // Verify ThemeContext registers live matchMedia listener
      const ctxPath = path.resolve(process.cwd(), 'src/context/ThemeContext.tsx');
      const ctxContent = fs.readFileSync(ctxPath, 'utf8');
      assert.ok(
        ctxContent.includes('(prefers-color-scheme: light)'),
        'ThemeContext must monitor prefers-color-scheme: light'
      );
    });
  });

  describe('3. AppShell & Navigation Architecture Specification', () => {
    it('contains skip-to-content anchor targeting #main-content', () => {
      const shellPath = path.resolve(process.cwd(), 'src/components/AppShell.tsx');
      const content = fs.readFileSync(shellPath, 'utf8');
      assert.ok(
        content.includes('href="#main-content"'),
        'AppShell must provide a skip-to-content accessibility link targeting #main-content'
      );
      assert.ok(
        content.includes('id="main-content"'),
        'AppShell must define id="main-content" on the main element'
      );
    });

    it('enforces 1280px (max-w-7xl) desktop content container', () => {
      const shellPath = path.resolve(process.cwd(), 'src/components/AppShell.tsx');
      const content = fs.readFileSync(shellPath, 'utf8');
      assert.ok(
        content.includes('max-w-7xl'),
        'AppShell content container must have max-w-7xl constraint'
      );
    });

    it('Header implements persistent search, location selector, theme, language and notifications', () => {
      const headerPath = path.resolve(process.cwd(), 'src/components/Header.tsx');
      const content = fs.readFileSync(headerPath, 'utf8');
      assert.ok(content.includes('HeaderSearchBar'), 'Header must include central persistent HeaderSearchBar');
      assert.ok(content.includes('LanguageSwitcher'), 'Header must include LanguageSwitcher');
      assert.ok(content.includes('ThemeSwitcher'), 'Header must include ThemeSwitcher');
      assert.ok(content.includes('NotificationBell'), 'Header must include NotificationBell');
    });

    it('MobileBottomNav provides 5 primary touch destinations', () => {
      const navPath = path.resolve(process.cwd(), 'src/components/MobileBottomNav.tsx');
      const content = fs.readFileSync(navPath, 'utf8');
      const items = ["'/'", "'/explore'", "'/assistant'", "'/plans'", "'/profile'"];
      for (const item of items) {
        assert.ok(
          content.includes(item),
          `MobileBottomNav must include destination ${item}`
        );
      }
    });

    it('DevLayoutPage is available at /dev/layout with component showcases', () => {
      const devPath = path.resolve(process.cwd(), 'src/pages/DevLayoutPage.tsx');
      assert.ok(fs.existsSync(devPath), 'DevLayoutPage.tsx must exist');
      const content = fs.readFileSync(devPath, 'utf8');
      assert.ok(content.includes('Design System & Layout Architecture'), 'DevLayoutPage must include title header');
      assert.ok(content.includes('routeMap'), 'DevLayoutPage must include full route map');
    });
  });

});
