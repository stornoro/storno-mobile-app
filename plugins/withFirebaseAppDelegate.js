const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withFirebaseAppDelegate(config) {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const appDelegatePath = path.join(
        config.modRequest.platformProjectRoot,
        config.modRequest.projectName,
        'AppDelegate.swift'
      );
      let contents = fs.readFileSync(appDelegatePath, 'utf8');

      if (!contents.includes('FirebaseApp.configure()')) {
        contents = contents.replace(
          'let delegate = ReactNativeDelegate()',
          'FirebaseApp.configure()\n    let delegate = ReactNativeDelegate()'
        );
      }

      fs.writeFileSync(appDelegatePath, contents);
      return config;
    },
  ]);
};
