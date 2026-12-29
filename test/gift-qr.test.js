import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encode } from 'uqr';
import { giftQr } from '../src/gift/qr.js';

function createElementNS(namespace, tag) {
  assert.equal(namespace, 'http://www.w3.org/2000/svg');
  return {
    tag, attrs: {}, children: [],
    setAttribute(name, value) { this.attrs[name] = String(value); },
    append(...nodes) { this.children.push(...nodes); },
  };
}

test('gift QR reproduces every module and keeps a four-module white border', t => {
  globalThis.document = { createElementNS };
  t.after(() => { delete globalThis.document; });
  for (const length of [140, 250, 350]) {
    const url = 'https://example.invalid/#gift=Ab_-'.padEnd(length, '0123abcXYZ');
    const svg = giftQr(url);
    const { data, size } = encode(url, { ecc: 'M', border: 0 });
    const side = size + 8;
    assert.equal(svg.tag, 'svg');
    assert.equal(svg.attrs.viewBox, '0 0 ' + side + ' ' + side);
    assert.equal(svg.attrs['shape-rendering'], 'crispEdges');
    assert.deepEqual(svg.children.map(node => node.tag), ['rect', 'path']);
    const [background, ink] = svg.children;
    assert.deepEqual(background.attrs, { width: String(side), height: String(side), fill: '#fff' });
    assert.equal(ink.attrs.fill, '#14142b');
    assert.doesNotMatch(JSON.stringify(svg), /example\.invalid|href|src|#gift/);

    const pixels = Array.from({ length: side }, () => Array(side).fill(false));
    for (const [, x, y, width] of ink.attrs.d.matchAll(/M(\d+) (\d+)h(\d+)v1H\1z/g)) {
      pixels[y].fill(true, Number(x), Number(x) + Number(width));
    }
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        assert.equal(pixels[y][x], data[y - 4]?.[x - 4] ?? false);
      }
    }
  }
});
