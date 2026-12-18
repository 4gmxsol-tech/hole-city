# tools/build-single.js

Builds one self-contained `hole-city.html`: every module and three.js bundled,
both data JSON files embedded, all 39 GLB models and their textures inlined as
data URIs, CSS inlined, service worker registration skipped under `file:`.
No network, no server. Run with esbuild and three installed:

    npm install three@0.160.0 esbuild@0.21.5
    node tools/build-single.js     # writes /downloads/hole-city.html
