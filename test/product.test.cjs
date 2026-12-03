const { test } = require('node:test');
const assert = require('node:assert/strict');
const { httpClient } = require('../dist/src/lib/secure-http.js');
const { localize } = require('../dist/src/lib/actions/localization.js');
const auth = { secret_text: 'fixture-only-key' };
const locale = 'zh-CN';
const source = { heading:'Welcome, ${name}!', 'a/b~c':[{ label:'Items: %d / %s' },42,true,null,''] };
const original = {'/heading':source.heading,'/a~1b~0c/0/label':source['a/b~c'][0].label};
const translated = {'/heading':'欢迎，${name}！','/a~1b~0c/0/label':'项目：%d / %s'};

test('sends only string leaf paths and restores nested content', async t => {
  const mock=t.mock.method(httpClient,'sendRequest',async () => ({status:200,body:{locale,data:translated}}));
  const result=await localize.run({auth,propsValue:{locale,format:'json',content:JSON.stringify(source)}});
  assert.deepEqual(JSON.parse(result.localizedContent),{heading:translated['/heading'],'a/b~c':[{label:translated['/a~1b~0c/0/label']},42,true,null,'']});
  assert.equal(mock.mock.callCount(),1);
  const request=mock.mock.calls[0].arguments[0];
  assert.equal(request.url,'https://api.acedata.cloud/localization/translate');
  assert.deepEqual(request.body,{input:original,locale,extension:'json',model:'gpt-3.5'});
});

test('preserves positional and named placeholders for plain text', async t => {
  const message='Welcome, {name}: %1$d / %%.';
  const localized='欢迎，{name}：%1$d / %% 。';
  const mock=t.mock.method(httpClient,'sendRequest',async () => ({status:200,body:{locale,data:{'/text':localized}}}));
  assert.deepEqual(await localize.run({auth,propsValue:{locale,format:'text',content:message}}),{locale,localizedContent:localized});
  assert.deepEqual(mock.mock.calls[0].arguments[0].body.input,{'/text':message});
});

test('rejects changed placeholders, locale and invalid JSON without replay', async t => {
  const propsValue={locale,format:'json',content:JSON.stringify(source)};
  const mock=t.mock.method(httpClient,'sendRequest',async () => ({status:200,body:{locale,data:{...translated,'/heading':'欢迎！'}}}));
  await assert.rejects(localize.run({auth,propsValue}),/supported placeholder/);
  mock.mock.mockImplementation(async () => ({status:200,body:{locale:'en',data:translated}}));
  await assert.rejects(localize.run({auth,propsValue}),/requested locale/);
  await assert.rejects(localize.run({auth,propsValue:{...propsValue,content:'[true, null, 2]'}}),/non-empty string/);
  assert.equal(mock.mock.callCount(),2);
});

test('preserves sequential placeholder order and rejects missing message paths', async t => {
  const mock=t.mock.method(httpClient,'sendRequest',async () => ({status:200,body:{locale,data:{'/text':'项目：%d / %s'}}}));
  await assert.rejects(localize.run({auth,propsValue:{locale,format:'text',content:'Items: %s / %d'}}),/supported placeholder/);
  mock.mock.mockImplementation(async () => ({status:200,body:{locale,data:{'/other':'你好'}}}));
  await assert.rejects(localize.run({auth,propsValue:{locale,format:'text',content:'Hello'}}),/message paths/);
  assert.equal(mock.mock.callCount(),2);
});

test('preserves an own __proto__ key without changing the object prototype', async t => {
  const content='{"__proto__":{"message":"Hello, {name}"},"count":2}';
  const mock=t.mock.method(httpClient,'sendRequest',async () => ({status:200,body:{locale,data:{'/__proto__/message':'你好，{name}'}}}));
  const result=await localize.run({auth,propsValue:{locale,format:'json',content}});
  const parsed=JSON.parse(result.localizedContent);
  assert.equal(Object.getPrototypeOf(parsed),Object.prototype);
  assert.equal(Object.hasOwn(parsed,'__proto__'),true);
  assert.equal(parsed.__proto__.message,'你好，{name}');
  assert.deepEqual(mock.mock.calls[0].arguments[0].body.input,{'/__proto__/message':'Hello, {name}'});
});
