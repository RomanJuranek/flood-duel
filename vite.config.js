import pkg from './package.json' with { type: 'json' };

export default {
  base: './', // relative asset paths: the build works from any URL path or static host
  define: { __APP_VERSION__: JSON.stringify(pkg.version) }, // shown on the setup screen
};
