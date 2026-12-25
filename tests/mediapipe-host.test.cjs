const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const REQUIRED_FILES = [
  'vision_bundle.mjs',
  'wasm/vision_wasm_internal.js',
  'wasm/vision_wasm_internal.wasm',
  'wasm/vision_wasm_nosimd_internal.js',
  'wasm/vision_wasm_nosimd_internal.wasm',
  'LICENSE.txt'
];

test('camera module loads MediaPipe runtime from same-origin paths only', async () => {
  const cameraModule = await import('../shared/camera.js');
  const visionUrl = new URL(cameraModule.MEDIAPIPE_VISION_URL);
  const wasmUrl = new URL(cameraModule.MEDIAPIPE_WASM_URL);

  assert.equal(visionUrl.protocol, 'file:');
  assert.equal(wasmUrl.protocol, 'file:');
  assert.match(visionUrl.pathname, /\/shared\/vendor\/mediapipe\/vision_bundle\.mjs$/);
  assert.match(wasmUrl.pathname, /\/shared\/vendor\/mediapipe\/wasm$/);

  for (const rel of ['shared/camera.js', 'poc/m5-mediapipe-mirror/app.js', 'poc/m6-fretdetection-marks/app.js']) {
    const source = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(source, /jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/i, `${rel} must not reference external CDNs`);
  }
});

test('package.json and package-lock.json pin MediaPipe 0.10.14 with integrity hash', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));

  assert.equal(pkg.devDependencies['@mediapipe/tasks-vision'], '0.10.14');
  const locked = lock.packages['node_modules/@mediapipe/tasks-vision'];
  assert.ok(locked, '@mediapipe/tasks-vision must exist in package-lock.json');
  assert.equal(locked.version, '0.10.14');
  assert.match(locked.integrity, /^sha512-[A-Za-z0-9+/=]+$/);
});

test('MediaPipe Apache-2.0 license and scoped packaging rules are present', () => {
  const license = fs.readFileSync(path.join(ROOT, 'shared/vendor/mediapipe/LICENSE.txt'), 'utf8');
  assert.match(license, /@mediapipe\/tasks-vision 0\.10\.14/);
  assert.match(license, /Apache License/);

  const packager = fs.readFileSync(path.join(ROOT, 'scripts/package-site.py'), 'utf8');
  const extLine = packager.match(/^EXTENSIONS\s*=\s*\{[^}]+\}/m);
  assert.ok(extLine, 'EXTENSIONS allowlist must be defined');
  assert.doesNotMatch(extLine[0], /\.wasm|\.mjs/, 'global EXTENSIONS must not allow .wasm or .mjs');

  const packagedDir = path.join(ROOT, '_site/shared/vendor/mediapipe');
  if (fs.existsSync(packagedDir)) {
    for (const rel of REQUIRED_FILES) {
      assert.ok(fs.existsSync(path.join(packagedDir, rel)), `_site missing ${rel}`);
    }
    for (const excluded of ['vision_bundle.cjs', 'vision_bundle.mjs.map', 'vision_bundle.cjs.map', 'vision.d.ts']) {
      assert.equal(fs.existsSync(path.join(packagedDir, excluded)), false, `_site must exclude ${excluded}`);
    }
  }
});
