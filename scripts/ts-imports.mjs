// Lets Node run the app's plain TypeScript files, which import each other without ".ts".
// Use: node --no-warnings --import ./scripts/ts-imports.mjs scripts/<test>.ts
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier)) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});
