import {test} from 'node:test';
import assert from 'node:assert/strict';
import {withPublishedCatalog,publishedCatalogUrl} from '../src/published-opportunities.js';
import {recommend,opportunitiesQuery} from '../src/opportunities.js';
import {buildApp} from '../src/app.js';
const checked='2026-11-28T08:00:00Z';
const fixture=(stamp=checked,items=true)=>({version:1,sources:[{id:'hack0',name:'Agenda ficticia',url:'https://hack0.dev/',checked_at:stamp,succeeded_at:stamp,status:'ok'}],items:items?[{
  id:'fixture-lima',title:'Encuentro ficticio',url:'https://example.org/evento',source_id:'hack0',source_url:'https://hack0.dev/eventos/fixture',
  type:'event',galaxies:['technology'],starts_at:'2026-12-01',ends_at:'2026-12-02',mode:'in_person',location:'Lima',country:'PE',city:'lima',deadline:null,checked_at:stamp,
}]:[]});
const response=value=>new Response(JSON.stringify(value),{headers:{'content-type':'text/plain'}});
const old=fixture('2026-11-13T08:00:00Z');
const current=fixture();

test('Vercel renueva el snapshot caducado, comparte solicitudes y respeta TTL sin reenviar identidad',async()=>{
  let clock=Date.parse(checked),calls=0;
  const catalog=withPublishedCatalog({get:()=>old},{now:()=>clock,fetchImpl:async(url,options)=>{
    calls++;assert.equal(url,publishedCatalogUrl);assert.equal(options.redirect,'error');
    assert.deepEqual(Object.keys(options.headers).sort(),['Accept','Cache-Control']);
    assert.ok(options.signal instanceof AbortSignal);return response(current);
  }});
  assert.equal(recommend(catalog.get(),{galaxies:['technology']},null,opportunitiesQuery.parse({}),clock).items.length,0);
  const results=await Promise.all([catalog.getFresh(),catalog.getFresh()]);
  assert.equal(calls,1);assert.deepEqual(results[0],current);
  assert.equal(recommend(catalog.get(),{galaxies:['technology']},null,opportunitiesQuery.parse({}),clock).items.length,1);
  results[0].items.length=0;assert.equal(catalog.get().items.length,1);
  await catalog.getFresh();assert.equal(calls,1);
  clock+=3600001;await catalog.getFresh();assert.equal(calls,2);
});
test('fallos, JSON inválido, respuestas enormes y redirecciones conservan fechas y reintentan después',async()=>{
  for(const bad of [()=>{throw new Error('timeout');},()=>response({version:99}),()=>new Response(null,{status:302}),()=>new Response('x'.repeat(2*1024*1024+1),{headers:{'content-type':'text/plain'}})]){
    let calls=0,clock=Date.parse(checked);
    const catalog=withPublishedCatalog({get:()=>old},{now:()=>clock,fetchImpl:async()=>{calls++;return bad();}});
    assert.deepEqual(await catalog.getFresh(),old);
    await catalog.getFresh();assert.equal(calls,1);
    clock+=300001;await catalog.getFresh();assert.equal(calls,2);
    assert.equal(catalog.get().items[0].checked_at,old.items[0].checked_at);
  }
});
test('una copia anterior no reemplaza la actual; un catálogo vacío nuevo o bloqueado sí',async()=>{
  const catalog=withPublishedCatalog({get:()=>current},{fetchImpl:async()=>response(old)});
  assert.deepEqual(await catalog.getFresh(),current);
  const blocked=fixture('2026-11-29T08:00:00Z',false);blocked.sources[0].status='blocked';blocked.sources[0].succeeded_at=checked;
  const empty=withPublishedCatalog({get:()=>current},{fetchImpl:async()=>response(blocked)});
  assert.deepEqual(await empty.getFresh(),blocked);
});
test('el estado distingue agenda caducada de ausencia de coincidencias',()=>{
  const query=opportunitiesQuery.parse({}),clock=Date.parse(checked);
  assert.equal(recommend(old,{galaxies:['technology']},null,query,clock).catalog_status,'stale');
  const noMatch=recommend(current,{galaxies:['arts']},null,query,clock);
  assert.equal(noMatch.items.length,0);assert.equal(noMatch.catalog_status,'fresh');
  assert.equal(recommend({items:[],sources:[]},null,null,query,clock).catalog_status,'unavailable');
});
test('la ruta privada espera el catálogo actualizado y no lo consulta sin sesión',async t=>{
  let calls=0;
  const today=new Date().toISOString();const fresh=fixture(today);fresh.items[0].ends_at='2099-12-02';
  const gateway={authenticate:async()=>({id:'fixture-user'}),getInterests:async()=>({galaxies:['technology']}),getDiscovery:async()=>null};
  const app=await buildApp({gateway,opportunities:{get:()=>old,getFresh:async()=>{calls++;return fresh;}}});t.after(()=>app.close());
  assert.equal((await app.inject('/web/opportunities')).statusCode,401);assert.equal(calls,0);
  const result=await app.inject({url:'/web/opportunities',headers:{cookie:'constela_access=fixture'}});
  assert.equal(result.statusCode,200);assert.equal(result.json().items.length,1);assert.equal(calls,1);
});
