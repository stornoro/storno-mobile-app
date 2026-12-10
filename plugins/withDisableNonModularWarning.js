const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

module.exports = function withDisableNonModularWarning(config) {
  return withDangerousMod(config, [
    'ios',
    async (config) => {
      const podfilePath = path.join(
        config.modRequest.platformProjectRoot,
        'Podfile'
      );
      let podfile = fs.readFileSync(podfilePath, 'utf8');

      const snippet = `
    # Fix Firebase build with static frameworks
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |bc|
        bc.build_settings['CLANG_WARN_NON_MODULAR_INCLUDE_IN_FRAMEWORK_MODULE'] = 'NO'
        # Disable module compilation for Firebase pods so they can access React Native types
        if target.name.start_with?('RNFB')
          bc.build_settings['DEFINES_MODULE'] = 'NO'
        end
      end
    end
    installer.pods_project.build_configurations.each do |bc|
      bc.build_settings['CLANG_WARN_NON_MODULAR_INCLUDE_IN_FRAMEWORK_MODULE'] = 'NO'
    end
  end
end`;

      podfile = podfile.replace(/(\s+end\s+end)\s*$/, snippet);

      fs.writeFileSync(podfilePath, podfile);
      return config;
    },
  ]);
};
