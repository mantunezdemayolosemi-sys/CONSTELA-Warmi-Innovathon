import { test } from 'node:test';
import assert from 'node:assert/strict';
import inject from 'light-my-request';
import { buildApp } from '../src/app.js';
import { createServerlessHandler, vercelWebOrigins } from '../api/serverless.js';

test('los dos dominios de producción permiten iniciar y renovar sesión solo en su propio host', async t => {
  const previous = 'https://constela-warmi-innovathon.vercel.app';
  const current = 'https://constela-innovathon.vercel.app';
  const session = { access_token: 'fixture-access', refresh_token: 'fixture-refresh' };
  const login = async () => ({ user: { id: 'fixture' }, session });
  const app = await buildApp({
    gateway: { login, refresh: login }, secureCookies: true,
    ...vercelWebOrigins(previous, 'production'),
  });
  t.after(() => app.close());
  const handler = createServerlessHandler(async () => app);
  const submit = (headers, url = '/web/login') => inject(handler, {
    method: 'POST', url, headers,
    payload: { email: 'fixture@example.invalid', password: 'fixture-password' },
  });
  for (const origin of [current, previous]) {
    const headers = { origin, host: new URL(origin).host, 'sec-fetch-site': 'same-origin' };
    const response = await submit(headers);
    assert.equal(response.statusCode, 200);
    assert.match(response.headers['set-cookie'][0], /Max-Age=3600/);
    assert.ok(response.headers['set-cookie'].every(c => c.includes('Secure') && !/domain=/i.test(c)));
    assert.equal((await submit({ ...headers, cookie: 'constela_refresh=fixture-refresh' }, '/web/refresh')).statusCode, 200);
  }
  const host = new URL(current).host;
  for (const headers of [
    { host, origin: previous }, { host }, { host, origin: current, 'sec-fetch-site': 'cross-site' },
    { host: 'other.vercel.app', origin: 'https://other.vercel.app' },
    { host: 'other.vercel.app', origin: current, 'x-forwarded-host': host },
  ]) {
    assert.equal((await submit(headers)).statusCode, 403);
  }
  assert.deepEqual(vercelWebOrigins(previous, 'preview'), { publicOrigin: previous });
  assert.deepEqual(vercelWebOrigins('https://other.example', 'production'), { publicOrigin: 'https://other.example' });
});

test('el adaptador serverless sirve rutas y assets y reutiliza el arranque concurrente', async t => {
  let initializations=0;
  const app=await buildApp({gateway:{},publicOrigin:'https://constela.example',secureCookies:true});
  t.after(()=>app.close());
  const handler=createServerlessHandler(async()=>{initializations++;return app;});
  const [health,moon,sky,three]=await Promise.all(['/health','/luna','/assets/luna-cielo.js','/vendor/three.module.js']
    .map(url=>inject(handler,{url})));
  assert.equal(health.statusCode,200);
  assert.equal(health.json().service,'constela-api');
  assert.match(moon.body,/moon-stage/);
  assert.match(sky.body,/makeSky/);
  assert.match(three.headers['content-type'],/javascript/);
  assert.equal(initializations,1);
  assert.equal((await inject(handler,{url:'/web/universe'})).statusCode,401);
  const forbidden=await inject(handler,{url:'/web/login',method:'POST',headers:{origin:'https://other.example'},payload:{}});
  assert.equal(forbidden.statusCode,403);
});

test('el adaptador no revela errores de configuración y permite reintentar un arranque fallido', async t => {
  let attempts=0;
  const app=await buildApp({gateway:{}});
  t.after(()=>app.close());
  const handler=createServerlessHandler(async()=>{
    if(++attempts===1)throw new Error('fixture-private-configuration');
    return app;
  });
  const failed=await inject(handler,{url:'/health'});
  assert.equal(failed.statusCode,503);
  assert.equal(failed.headers['cache-control'],'no-store');
  assert.ok(!failed.body.includes('fixture-private-configuration'));
  assert.equal((await inject(handler,{url:'/health'})).statusCode,200);
});

test('las dependencias arrancan sin require(ESM), como en el runtime de Vercel', async () => {
  const {execFileSync}=await import('node:child_process');
  const entry=new URL('../api/serverless.js',import.meta.url).href;
  assert.doesNotThrow(()=>execFileSync(process.execPath,
    ['--no-experimental-require-module','--input-type=module','-e',`await import(${JSON.stringify(entry)})`],
    {stdio:'pipe',timeout:15000}));
});
