module.exports = {
  globDirectory: 'build',
  globPatterns: [
    '**/*.{html,js,css,ico,png,svg,json,glb,gltf,woff,woff2,ttf}'
  ],
  swSrc: 'src/sw-src.js',
  swDest: 'build/service-worker.js',
  // Aumenta si tienes modelos/imagenes grandes
  maximumFileSizeToCacheInBytes: 15 * 1024 * 1024
};
