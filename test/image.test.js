const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { upload, thumbnailFrom } = require('../src/services/image.service');

test('large photo is shrunk to webp data URL, thumbnail is smaller', async () => {
  const noise = Buffer.alloc(3000 * 2000 * 3).map(() => Math.random() * 256);
  const jpg = await sharp(noise, { raw: { width: 3000, height: 2000, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();

  const [img] = await upload([{ buffer: jpg }]);
  assert.match(img, /^data:image\/webp;base64,/);
  const meta = await sharp(Buffer.from(img.split(',')[1], 'base64')).metadata();
  assert.equal(meta.width, 1000);
  assert.ok(img.length < jpg.length / 3, `stored ${img.length} vs original ${jpg.length}`);

  const thumb = await thumbnailFrom(img);
  assert.equal((await sharp(Buffer.from(thumb.split(',')[1], 'base64')).metadata()).width, 300);
  assert.equal(await thumbnailFrom(undefined), null);
  await assert.rejects(upload([{ buffer: Buffer.from('not an image') }]));
});
