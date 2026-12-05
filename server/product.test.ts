import { describe, expect, it } from 'vitest';
import { fetchHtml, formatPrice, parseProduct, privateAddress, safeUrl, splitLink } from './product.ts';

describe('shop links', () => {
  it('splits a link from the words around it', () => {
    expect(splitLink('Red scarf https://shop.example/p/1, please')).toEqual({ url: 'https://shop.example/p/1', rest: 'Red scarf please' });
    expect(splitLink('fluffy socks')).toEqual({ url: null, rest: 'fluffy socks' });
    expect(splitLink('javascript:alert(1)').url).toBeNull();
  });

  it('refuses odd URLs', () => {
    expect(safeUrl('ftp://x.example/a')).toBeNull();
    expect(safeUrl('https://user:pw@x.example/')).toBeNull();
    expect(safeUrl('http://x.example:6379/')).toBeNull();
    expect(safeUrl('https://x.example/a')).toBe('https://x.example/a');
  });

  it('treats private and local addresses as off limits', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', '::ffff:127.0.0.1'])
      expect(privateAddress(ip), ip).toBe(true);
    for (const ip of ['93.184.216.34', '8.8.8.8', '2606:4700::1111']) expect(privateAddress(ip), ip).toBe(false);
  });

  it('never fetches a host that resolves to a private address, even after a redirect', async () => {
    const calls: string[] = [];
    const f = (async (url: string) => {
      calls.push(url);
      return new Response(null, { status: 302, headers: { location: 'http://inside.example/secret' } });
    }) as typeof fetch;
    const resolve = async (h: string) => (h === 'inside.example' ? ['10.0.0.5'] : ['93.184.216.34']);
    expect(await fetchHtml('https://shop.example/x', resolve, f)).toBeNull();
    expect(calls).toEqual(['https://shop.example/x']);
    expect(await fetchHtml('http://169.254.169.254/latest', resolve, f)).toBeNull();
    expect(await fetchHtml('http://localhost/', resolve, f)).toBeNull();
  });

  it('reads JSON-LD first, then Open Graph', () => {
    const html = `<html><head><title>Ignore me</title>
      <meta property="og:site_name" content="Knit &amp; Co">
      <meta property="og:image" content="/img/scarf.jpg">
      <script type="application/ld+json">{"@graph":[{"@type":"WebSite"},{"@type":"Product","name":"Red wool scarf","offers":[{"price":"24.5","priceCurrency":"GBP"}]}]}</script>
      </head></html>`;
    expect(parseProduct(html, 'https://knit.example/p/1')).toEqual({
      url: 'https://knit.example/p/1',
      site: 'Knit & Co',
      title: 'Red wool scarf',
      image: 'https://knit.example/img/scarf.jpg',
      price: '£24.50',
    });
    const og = `<meta content="Tiny cactus" property="og:title"><meta property="product:price:amount" content="12"><meta property="product:price:currency" content="USD">`;
    expect(parseProduct(og, 'http://www.plants.example/c')).toEqual({ url: 'http://www.plants.example/c', site: 'plants.example', title: 'Tiny cactus', price: '$12.00' });
    expect(parseProduct('<title>Just a moment...</title><meta property="og:image" content="https://x.example/">', 'https://x.example/')).toEqual({ url: 'https://x.example/', site: 'x.example' });
    expect(parseProduct('<p>nothing</p>', 'https://x.example/')).toEqual({ url: 'https://x.example/', site: 'x.example' });
  });

  it('formats prices and ignores nonsense', () => {
    expect(formatPrice('19.99', 'EUR')).toBe('€19.99');
    expect(formatPrice('abc', 'USD')).toBeUndefined();
    expect(formatPrice(0, 'USD')).toBeUndefined();
  });
});
