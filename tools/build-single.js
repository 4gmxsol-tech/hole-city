const esbuild = require('esbuild');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const VENDOR = fs.existsSync(path.join(ROOT, 'vendor/three.module.js'));
const THREE_MAIN = VENDOR ? path.join(ROOT, 'vendor/three.module.js')
  : path.join(path.dirname(require.resolve('three')), 'three.module.js');
const THREE_ADDONS = VENDOR ? path.join(ROOT, 'vendor/addons')
  : path.join(path.dirname(require.resolve('three')), '..', 'examples/jsm');

function inlineGlbTextures(buf, dir) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) return buf;
  let off = 12, json = null, bin = null;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(data.toString('utf8'));
    else if (type === 0x004e4942) bin = data;
    off += 8 + len;
  }
  if (!json || !json.images) return buf;
  let changed = false;
  for (const img of json.images) {
    if (!img.uri || /^data:/.test(img.uri)) continue;
    const p = path.join(dir, img.uri);
    if (!fs.existsSync(p)) continue;
    const mime = p.endsWith('.png') ? 'image/png' : p.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream';
    img.uri = 'data:' + mime + ';base64,' + fs.readFileSync(p).toString('base64');
    changed = true;
  }
  if (!changed) return buf;
  const jsonBuf = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20);
  const binBuf = bin || Buffer.alloc(0);
  const binPad = Buffer.alloc((4 - (binBuf.length % 4)) % 4, 0);
  const total = 12 + 8 + jsonBuf.length + jsonPad.length + (binBuf.length ? 8 + binBuf.length + binPad.length : 0);
  const out = Buffer.alloc(total);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jsonBuf.length + jsonPad.length, 12); out.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(out, 20); jsonPad.copy(out, 20 + jsonBuf.length);
  let o = 20 + jsonBuf.length + jsonPad.length;
  if (binBuf.length) {
    out.writeUInt32LE(binBuf.length + binPad.length, o); out.writeUInt32LE(0x004e4942, o + 4);
    binBuf.copy(out, o + 8); binPad.copy(out, o + 8 + binBuf.length);
  }
  return out;
}

(async () => {
  const res = await esbuild.build({
    entryPoints: [path.join(ROOT, 'js/main.js')],
    bundle: true, format: 'iife', minify: true, target: ['es2020'], write: false,
    legalComments: 'none', logLevel: 'warning',
    plugins: [{
      name: 'three-alias',
      setup(b) {
        b.onResolve({ filter: /^three$/ }, () => ({ path: THREE_MAIN }));
        b.onResolve({ filter: /^three\/addons\// }, (a) => ({ path: path.join(THREE_ADDONS, a.path.replace('three/addons/', '')) }));
      }
    }]
  });
  const code = res.outputFiles[0].text;
  const levels = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/levels.json'), 'utf8'));
  const assets = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/assets.json'), 'utf8'));
  let inlined = 0, missing = 0;
  for (const e of assets.assets) {
    // procedural props have no model file: they are built from primitives at load
    if (!e.file) { continue; }
    const p = path.join(ROOT, e.file);
    if (fs.existsSync(p)) {
      let b = fs.readFileSync(p);
      if (e.file.endsWith('.glb')) b = inlineGlbTextures(b, path.dirname(p));
      const mime = e.file.endsWith('.glb') ? 'model/gltf-binary' : 'application/octet-stream';
      e.file = 'data:' + mime + ';base64,' + b.toString('base64');
      inlined++;
    } else missing++;
  }
  const shim = `(function(){var D=${JSON.stringify({ 'data/levels.json': levels, 'data/assets.json': assets })};
var of=window.fetch?window.fetch.bind(window):null;
window.fetch=function(u,o){var k=String(u).replace(/^\\.?\\//,'');if(Object.prototype.hasOwnProperty.call(D,k))return Promise.resolve(new Response(JSON.stringify(D[k]),{status:200,headers:{'Content-Type':'application/json'}}));return of?of(u,o):Promise.reject(new Error('offline'));};
})();`;
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  html = html.replace('<link rel="stylesheet" href="css/style.css" />', '<style>\n' + css + '\n</style>');
  html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, '');
  // A file:// copy cannot be installed and has no sibling files, so the web-app
  // manifest and the touch icon would only 404 here. The served site keeps them.
  html = html.replace(/<link rel="manifest"[^>]*>\n?/, '');
  html = html.replace(/<link rel="apple-touch-icon"[^>]*>\n?/, '');
  html = html.replace(/<script type="module" src="js\/main\.js\?v=\d+"><\/script>/, '<!--BUNDLE-->');
  if (/src="js\/|href="css\/|importmap/.test(html)) throw new Error('build left an external reference behind');
  // Data-URI scripts: the HTML parser never sees the JS, so shader source with
  // newlines or stray markup can never break the document.
  const uri = (t) => 'data:text/javascript;charset=utf-8;base64,' + Buffer.from(t, 'utf8').toString('base64');
  html = html.replace('<!--BUNDLE-->', '<script src="' + uri(shim) + '"></script>\n<script src="' + uri(code) + '"></script>');
  fs.writeFileSync(process.env.OUT || path.join(ROOT, '..', 'hole-city.html'), html);
  console.log(JSON.stringify({ bundleKB: Math.round(code.length / 1024), htmlMB: +(fs.statSync('/downloads/hole-city.html').size / 1048576).toFixed(2), modelsInlined: inlined, modelsMissing: missing }));
})();
