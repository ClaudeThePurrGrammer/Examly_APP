import assert from 'node:assert/strict';
import { test } from 'node:test';

import { normalizeSyllabus } from '../lib/syllabus';
import {
  LinkError,
  assertPublicUrl,
  fetchLinkText,
  htmlToText,
  isPrivateAddress,
  xmlRunsToText,
} from '../lib/to-markdown';

test('htmlToText keeps visible text per block and drops scripts, styles and tags', () => {
  const html =
    '<html><head><title>x</title></head><body><nav>menu</nav><h1>Derivate</h1><p>Il limite &amp; la <b>continuità</b></p><script>alert(1)</script><ul><li>uno</li><li>due</li></ul></body></html>';
  assert.equal(htmlToText(html), 'Derivate\nIl limite & la continuità\nuno\ndue');
});

test('xmlRunsToText joins the runs of a paragraph and separates paragraphs', () => {
  const xml = '<w:p><w:r><w:t>Ciao </w:t></w:r><w:r><w:t xml:space="preserve">mondo</w:t></w:r></w:p><w:p><w:r><w:t>Riga &lt;2&gt;</w:t></w:r></w:p>';
  assert.equal(xmlRunsToText(xml), 'Ciao mondo\nRiga <2>');
});

test('isPrivateAddress rejects loopback, private, link-local, CGNAT and mapped IPv6', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
  for (const ip of ['8.8.8.8', '172.32.0.1', '151.101.1.1', '2606:4700::1111']) {
    assert.equal(isPrivateAddress(ip), false, ip);
  }
});

test('assertPublicUrl: only public https, no credentials, no video sites, no private resolution', async () => {
  const pub = async () => ['93.184.216.34'];
  const priv = async () => ['10.0.0.5'];
  await assert.doesNotReject(assertPublicUrl('https://example.com/a', pub));
  await assert.rejects(assertPublicUrl('http://example.com', pub), { code: 'invalid_url' });
  await assert.rejects(assertPublicUrl('https://user:pw@example.com', pub), { code: 'invalid_url' });
  await assert.rejects(assertPublicUrl('not a url', pub), { code: 'invalid_url' });
  await assert.rejects(assertPublicUrl('https://youtu.be/abc', pub), { code: 'unsupported_link' });
  await assert.rejects(assertPublicUrl('https://localhost/x', pub), { code: 'private_address' });
  await assert.rejects(assertPublicUrl('https://169.254.169.254/latest', pub), { code: 'private_address' });
  await assert.rejects(assertPublicUrl('https://[::1]/', pub), { code: 'private_address' });
  await assert.rejects(assertPublicUrl('https://evil.example/', priv), { code: 'private_address' });
});

test('fetchLinkText follows a redirect only to another public address', async () => {
  const resolve = async (host: string) => (host === 'internal.example' ? ['10.0.0.9'] : ['93.184.216.34']);
  const html = (text: string) =>
    new Response(`<p>${text}</p>`, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } });

  const ok = (async (input: URL | string) =>
    String(input).includes('/start')
      ? new Response(null, { status: 302, headers: { location: 'https://example.com/end' } })
      : html('fine')) as typeof fetch;
  assert.equal(await fetchLinkText('https://example.com/start', ok, resolve), 'fine');

  const toPrivate = (async () =>
    new Response(null, { status: 302, headers: { location: 'https://internal.example/x' } })) as typeof fetch;
  await assert.rejects(fetchLinkText('https://example.com/start', toPrivate, resolve), (error) => {
    assert.ok(error instanceof LinkError);
    assert.equal(error.code, 'private_address');
    return true;
  });

  const notText = (async () =>
    new Response('%PDF', { status: 200, headers: { 'content-type': 'application/pdf' } })) as typeof fetch;
  await assert.rejects(fetchLinkText('https://example.com/f.pdf', notText, resolve), { code: 'unsupported_link' });
});

test('normalizeSyllabus clamps hours and difficulty, drops empty and repeated titles', () => {
  const topics = normalizeSyllabus([
    { title: '  Limiti   e continuità ', estimatedHours: 900, difficulty: 9 },
    { title: 'limiti e continuità', estimatedHours: 2, difficulty: 2 },
    { title: '', estimatedHours: 2, difficulty: 2 },
    { title: 'Derivate', estimatedHours: 'molte', difficulty: 0 },
    { title: 'Integrali', estimatedHours: 0.1, difficulty: 2.6 },
    null,
    { estimatedHours: 3 },
  ]);
  assert.deepEqual(topics, [
    { title: 'Limiti e continuità', estimatedHours: 40, difficulty: 5 },
    { title: 'Derivate', estimatedHours: 3, difficulty: 1 },
    { title: 'Integrali', estimatedHours: 0.5, difficulty: 3 },
  ]);
  assert.deepEqual(normalizeSyllabus({ topics: [{ title: 'A', estimatedHours: 1, difficulty: 1 }] }).length, 1);
  assert.deepEqual(normalizeSyllabus('boh'), []);
});

test('officeToText reads a docx and orders the slides of a pptx', async () => {
  const { default: JSZip } = await import('jszip');
  const { DOCX_MIME, PPTX_MIME, officeToText } = await import('../lib/to-markdown');

  const docx = new JSZip();
  docx.file('word/document.xml', '<w:document><w:body><w:p><w:r><w:t>Primo</w:t></w:r></w:p><w:p><w:r><w:t>Secondo</w:t></w:r></w:p></w:body></w:document>');
  assert.equal(await officeToText(await docx.generateAsync({ type: 'nodebuffer' }), DOCX_MIME), 'Primo\nSecondo');

  const pptx = new JSZip();
  pptx.file('ppt/slides/slide10.xml', '<p:sld><a:p><a:r><a:t>Dieci</a:t></a:r></a:p></p:sld>');
  pptx.file('ppt/slides/slide2.xml', '<p:sld><a:p><a:r><a:t>Due</a:t></a:r></a:p></p:sld>');
  assert.equal(
    await officeToText(await pptx.generateAsync({ type: 'nodebuffer' }), PPTX_MIME),
    '## Slide 2\nDue\n\n## Slide 10\nDieci',
  );

  await assert.rejects(officeToText(Buffer.from('non è uno zip'), DOCX_MIME));
});

test('ownedStoragePath accepts only a flat file in the user\'s own folder', async () => {
  const { ownedStoragePath } = await import('../lib/to-markdown');
  assert.equal(ownedStoragePath('u1/1730-appunti.pdf', 'u1'), 'u1/1730-appunti.pdf');
  for (const bad of ['u2/a.pdf', 'u1/', 'u1/../a.pdf', 'u1/a/b.pdf', 'u1/a?b.pdf', 42, undefined, 'u10/a.pdf']) {
    assert.equal(ownedStoragePath(bad, 'u1'), null, String(bad));
  }
});
