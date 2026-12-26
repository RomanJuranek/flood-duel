import pkg from './package.json' with { type: 'json' };

export default {
  base: './', // relative asset paths: the build works from any URL path or static host
  build: { rollupOptions: { input: { home: 'index.html', play: 'play/index.html' } } }, // homepage at /, game at /play/
  define: { __APP_VERSION__: JSON.stringify(pkg.version) }, // shown on the setup screen
};
