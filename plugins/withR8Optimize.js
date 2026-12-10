const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/**
 * R8 at full strength for release builds (see the r8-analyzer report):
 * - the optimized default rules file instead of the plain one,
 * - the new resource shrinker (AGP 8.6–9.0 needs the flag).
 * minifyEnabled / shrinkResources themselves come from expo-build-properties.
 */
module.exports = function withR8Optimize(config) {
  config = withAppBuildGradle(config, (c) => {
    c.modResults.contents = c.modResults.contents.replace(
      'getDefaultProguardFile("proguard-android.txt")',
      'getDefaultProguardFile("proguard-android-optimize.txt")',
    );
    return c;
  });
  config = withGradleProperties(config, (c) => {
    const key = 'android.r8.optimizedResourceShrinking';
    c.modResults = c.modResults.filter((item) => !(item.type === 'property' && item.key === key));
    c.modResults.push({ type: 'property', key, value: 'true' });
    return c;
  });
  return config;
};
