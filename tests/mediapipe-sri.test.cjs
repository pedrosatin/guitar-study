const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:4173';
  const baseOrigin = new URL(base).origin;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--use-fake-device-for-media-stream']
  });

  try {
    for (const mod of ['m5-mediapipe-mirror', 'm6-fretdetection-marks']) {
      const context = await browser.newContext({permissions: ['camera']});
      const localMediaPipe = new Map();
      const externalRequests = [];

      await context.route('**/*', route => {
        const url = route.request().url();
        if (url.startsWith(baseOrigin) || url.startsWith('data:') || url.startsWith('blob:')) {
          return route.continue();
        }
        externalRequests.push(url);
        return route.abort();
      });

      const page = await context.newPage();
      const pageErrors = [];
      page.on('pageerror', err => pageErrors.push(err.message));
      page.on('response', res => {
        if (res.url().startsWith(`${baseOrigin}/shared/vendor/mediapipe/`)) {
          localMediaPipe.set(new URL(res.url()).pathname, {
            status: res.status(),
            contentType: res.headers()['content-type'] || ''
          });
        }
      });

      await page.goto(`${base}/poc/${mod}/`);
      await page.locator('#start').click();
      await page.waitForFunction(() => document.querySelector('#status').textContent.includes('Câmera ligada'));

      await page.locator('details').filter({has: page.locator('#tracking')}).locator('summary').click();
      await page.locator('#tracking').check();
      await page.waitForFunction(() => {
        const text = document.querySelector('#tracking-status').textContent || '';
        return text.includes('indisponíveis') || text.includes('indisponível') || text.includes('localizada') || text.includes('ligada');
      }, {timeout: 20000});

      const jsdelivrRequests = externalRequests.filter(url => url.includes('jsdelivr'));
      assert.deepEqual(jsdelivrRequests, [], `${mod} must not request jsDelivr`);

      const bundle = localMediaPipe.get('/shared/vendor/mediapipe/vision_bundle.mjs');
      assert.ok(bundle, `${mod} must fetch local vision_bundle.mjs`);
      assert.equal(bundle.status, 200);
      assert.match(bundle.contentType, /javascript/i);

      const wasmLoaderEntry = [...localMediaPipe.entries()].find(([p]) => /\/wasm\/vision_wasm_(?:nosimd_)?internal\.js$/.test(p));
      assert.ok(wasmLoaderEntry, `${mod} must fetch local WASM loader script`);
      assert.equal(wasmLoaderEntry[1].status, 200);
      assert.match(wasmLoaderEntry[1].contentType, /javascript/i);

      const wasmBinaryEntry = [...localMediaPipe.entries()].find(([p]) => /\/wasm\/vision_wasm_(?:nosimd_)?internal\.wasm$/.test(p));
      assert.ok(wasmBinaryEntry, `${mod} must fetch local WASM binary`);
      assert.equal(wasmBinaryEntry[1].status, 200);
      assert.match(wasmBinaryEntry[1].contentType, /^application\/wasm\b/i);

      assert.deepEqual(pageErrors, [], `${mod} must not throw uncaught page errors`);
      await page.locator('#stop').click();
      await context.close();
    }

    console.log('PASS mediapipe self-hosted: m5 and m6 load vision_bundle.mjs + WASM locally with zero jsDelivr requests and application/wasm MIME type.');
  } finally {
    await browser.close();
  }
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
