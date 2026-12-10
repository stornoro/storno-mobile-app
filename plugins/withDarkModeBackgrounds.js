/**
 * Config plugin: apply dark-mode-safe native backgrounds.
 *
 * - iOS: sets the root UIWindow background to `.systemBackground` so the
 *   window doesn't flash white under the React layer in dark mode (the
 *   default UIWindow bg is white on all devices regardless of appearance).
 * - Android: adds a `windowBackground` color token, wires `android:statusBarColor`
 *   and `android:windowBackground` to it in AppTheme, and writes a
 *   `values-night/colors.xml` override with the dark palette so the
 *   DayNight theme swaps automatically.
 *
 * Needed because ios/ and android/ are gitignored / regenerated on every
 * `expo prebuild`, so direct edits to the native files don't persist.
 */
const {
  withAndroidStyles,
  withAndroidColors,
  withDangerousMod,
  AndroidConfig,
} = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

const LIGHT_WINDOW_BG = '#ffffff';
const DARK_WINDOW_BG = '#0f172a';

function withIosWindowBackground(config) {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const appDelegatePath = path.join(
        cfg.modRequest.platformProjectRoot,
        cfg.modRequest.projectName,
        'AppDelegate.swift'
      );
      if (!fs.existsSync(appDelegatePath)) return cfg;

      let contents = fs.readFileSync(appDelegatePath, 'utf8');
      if (!contents.includes('window?.backgroundColor')) {
        contents = contents.replace(
          /(window = UIWindow\(frame: UIScreen\.main\.bounds\))/,
          '$1\n    window?.backgroundColor = .systemBackground'
        );
        fs.writeFileSync(appDelegatePath, contents);
      }
      return cfg;
    },
  ]);
}

function withAndroidWindowColors(config) {
  return withAndroidColors(config, (cfg) => {
    cfg.modResults = AndroidConfig.Colors.setColorItem(
      { $: { name: 'windowBackground' }, _: LIGHT_WINDOW_BG },
      cfg.modResults
    );
    cfg.modResults = AndroidConfig.Colors.setColorItem(
      { $: { name: 'statusBarColor' }, _: LIGHT_WINDOW_BG },
      cfg.modResults
    );
    return cfg;
  });
}

function withAppThemeWindowAttrs(config) {
  return withAndroidStyles(config, (cfg) => {
    const themeNames = ['AppTheme'];
    cfg.modResults.resources.style = (cfg.modResults.resources.style ?? []).map(
      (style) => {
        if (!themeNames.includes(style.$.name)) return style;
        const items = style.item ?? [];
        const overrides = {
          'android:statusBarColor': '@color/statusBarColor',
          'android:windowBackground': '@color/windowBackground',
        };
        for (const [name, value] of Object.entries(overrides)) {
          const existing = items.find((i) => i.$.name === name);
          if (existing) {
            existing._ = value;
          } else {
            items.push({ $: { name }, _: value });
          }
        }
        style.item = items;
        return style;
      }
    );
    return cfg;
  });
}

function withNightColors(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const resDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app/src/main/res'
      );
      const nightDir = path.join(resDir, 'values-night');
      fs.mkdirSync(nightDir, { recursive: true });
      fs.writeFileSync(
        path.join(nightDir, 'colors.xml'),
        `<resources>\n  <color name="splashscreen_background">${DARK_WINDOW_BG}</color>\n  <color name="iconBackground">${DARK_WINDOW_BG}</color>\n  <color name="colorPrimary">#3b82f6</color>\n  <color name="colorPrimaryDark">${DARK_WINDOW_BG}</color>\n  <color name="windowBackground">${DARK_WINDOW_BG}</color>\n  <color name="statusBarColor">${DARK_WINDOW_BG}</color>\n</resources>\n`
      );
      return cfg;
    },
  ]);
}

module.exports = function withDarkModeBackgrounds(config) {
  config = withIosWindowBackground(config);
  config = withAndroidWindowColors(config);
  config = withAppThemeWindowAttrs(config);
  config = withNightColors(config);
  return config;
};
