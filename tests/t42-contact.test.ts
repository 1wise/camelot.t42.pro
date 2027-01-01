import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {T42Contact, T42ContactFrame, T42_CONTACT_EMAIL, t42ContactUrl} from '../src/components/T42Contact';
test('contact goes only to the institutional origin and never includes session parameters', () => {
  for (const [host, id] of [['labyrinth.t42.pro','labyrinth'],['camelot.t42.pro','camelot'],['untrusted.example?session=secret','labyrinth']]) {
    const url=new URL(t42ContactUrl(host));
    assert.equal(url.origin,'https://t42.pro'); assert.equal(url.pathname,'/contacto/');
    assert.deepEqual([...url.searchParams], [['origen',id],['pagina','/']]);
  }
  assert.equal(T42_CONTACT_EMAIL,'info@t42.pro');
});
test('iframe loads only upon request, forms allowed, no scripts or game state',()=>{
  const closed=renderToStaticMarkup(React.createElement(T42Contact));
  assert.ok(closed.includes('Formulario directo')&&closed.includes('mailto:info@t42.pro'));
  assert.ok(!closed.includes('<iframe'));
  const open=renderToStaticMarkup(React.createElement(T42ContactFrame,{open:true,url:t42ContactUrl('labyrinth.t42.pro')}));
  assert.ok(open.includes('<iframe')&&open.includes('referrerPolicy="origin"')&&open.includes('allow-forms allow-same-origin'));
  assert.ok(!open.includes('allow-scripts')&&!open.includes('allow-top-navigation'));
  const beta=readFileSync('src/components/BetaHubSection.tsx','utf8');
  assert.ok(beta.includes('contactEmail: T42_CONTACT_EMAIL')&&beta.includes('<T42Contact />')&&!beta.includes('jeeves@t42.pro'));
});
