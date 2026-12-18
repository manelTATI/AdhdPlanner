// Metro = the bundler that packs the app's JavaScript.
// PowerSync ships one package for phones (@powersync/react-native) and one for
// browsers (@powersync/web). This config makes sure each platform only loads its own.
// Based on: https://docs.powersync.com/client-sdk-references/react-native-and-expo/react-native-web-support
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Expo drops the "react-native" export condition on web; PowerSync's web build
// is published under "react-native-web", so add that condition back for web.
config.resolver.unstable_conditionsByPlatform = config.resolver.unstable_conditionsByPlatform ?? {};
config.resolver.unstable_conditionsByPlatform.web = [
  ...(config.resolver.unstable_conditionsByPlatform.web ?? []),
  'react-native-web',
];

const defaultResolve = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolve ?? context.resolveRequest;
  if (platform === 'web') {
    if (moduleName === '@powersync/react-native' || moduleName === '@op-engineering/op-sqlite') {
      return { type: 'empty' };
    }
    if (moduleName === 'react-native') {
      return resolve(context, 'react-native-web', platform);
    }
  } else if (moduleName === '@powersync/web') {
    return { type: 'empty' };
  } else if (
    moduleName.startsWith('node:') &&
    context.originModulePath.includes(`${require('path').sep}@powersync${require('path').sep}adapter-sql-js`)
  ) {
    // The Expo Go SQLite adapter (sql.js) only touches node:fs / node:crypto when
    // running under Node.js, never on a phone. Give Metro an empty stub for them.
    return { type: 'empty' };
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;
