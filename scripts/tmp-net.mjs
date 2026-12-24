#!/usr/bin/env node
/**
 * Impostor (videogame mode): maps you can really walk, unit challenges you can really solve, the rules, and whole
 * matches played by bots on a fast clock. Bundles the TypeScript sources with rolldown and runs them in Node.
 * npm run test:impostor
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = process.cwd();
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = globalThis.window ?? { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: globalThis.localStorage, addEventListener() {}, removeEventListener() {} };
globalThis.location = globalThis.location ?? { pathname: '/', search: '', hostname: 'test', protocol: 'http:', origin: 'http://test', href: 'http://test/' };

// BUNDLE-START
const { build } = await import('rolldown');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ecyr-impostor-'));
const entry = path.join(tmp, 'entry.ts');
const G = '@/features/impostor/game';
fs.writeFileSync(entry, `export * as E from '${G}/engine';
export { MAP_SPECS, mapOf } from '${G}/maps';
export * as U from '${G}/units';
export * as J from '${G}/jobs';
export { Bot, PACE } from '${G}/bots';
export { Relay } from '@/lib/relay';
export { missionDefs } from '${G}/missions';
`);
await build({
  input: entry, cwd: ROOT, resolve: { alias: { '@': path.join(ROOT, 'src') } }, platform: 'node',
  transform: { define: { 'import.meta.env': '{"DEV":false,"PROD":true}' } }, logLevel: 'silent',
  output: { file: path.join(tmp, 'out.mjs'), format: 'esm', codeSplitting: false },
});
const { E, MAP_SPECS, mapOf, U, J, Bot, PACE, Relay, missionDefs } = await import(pathToFileURL(path.join(tmp, 'out.mjs')).href);

const { WebSocketServer } = await import('ws');
globalThis.location={pathname:'/',search:'',hostname:'127.0.0.1',protocol:'http:'};
const wss=new WebSocketServer({port:8787,host:'127.0.0.1'}); const room=new Map(); const stat={};
wss.on('connection',(ws,req)=>{const u=new URL(req.url,'http://x');const id=u.searchParams.get('id'),role=u.searchParams.get('role');room.set(id,{ws,role});stat[id]={n:0,b:0,max:0,win:[]};
 for(const[p,o]of room)if(p!==id)o.ws.send(JSON.stringify({f:'_sys',d:{type:'peer-join',id,role}}));
 ws.on('message',(raw)=>{const t=Date.now(),s=stat[id];s.n++;s.max=Math.max(s.max,raw.length);s.win.push(t);while(s.win[0]<t-1000)s.win.shift();s.peak=Math.max(s.peak||0,s.win.length);const e=JSON.parse(raw);if(e.t==='_ping')return;const out=JSON.stringify({f:id,d:e.d});for(const[p,o]of room){if(p===id)continue;if(e.t==='host'?o.role!=='host':e.t&&e.t!==p)continue;o.ws.send(out);stat[p].b+=out.length;}});});

const s=E.createState('AB12');s.settings.impostors=3;const pos={};const r=new Relay('AB12','host-1','host');
const send=(o)=>o.forEach(x=>r.send(x.msg,x.to)),st=()=>r.send({k:'state',s:E.publicState(s,Date.now())});
r.on(e=>{if(e.f==='_sys')return;const m=e.d,p=e.f,now=Date.now();if(m.k==='pos'){pos[p]={x:m.x,y:m.y,vent:m.v};return;}const a={hello:()=>E.hello(s,p,m.name,m.look),kill:()=>E.kill(s,p,m.target,pos,now),report:()=>E.report(s,p,m.body,pos,now),task:()=>E.taskDone(s,p,m.station,now),vote:()=>E.vote(s,p,m.target,now),chat:()=>E.chat(s,p,m.text,now),sabotage:()=>E.sabotage(s,p,m.kind,now),doors:()=>E.doors(s,p,m.room,now),ready:()=>E.ready(s,p,now),fixLights:()=>E.fixLights(s,p,pos,now),fixWifi:()=>E.fixWifi(s,p,pos,now),hold:()=>E.hold(s,p,m.panel,m.on,pos,now)}[m.k];send(a?.()||[]);st();});
let beat=0;setInterval(()=>{const k=()=>s.phase+s.meeting?.stage+!!s.sabotage+!!s.doors,a=k(),o=E.tick(s,Date.now(),pos);if(o.length||a!==k()){send(o);st();}else if(++beat%8===0)st();},250);
const bots=Array.from({length:19},(_,i)=>new Bot('AB12','bot-'+i,'Bot'+i,{color:i%16,hat:'none',face:'none',extra:'none'}));
setTimeout(()=>{send(E.startGame(s,Date.now()));st();},2500);
setTimeout(()=>{const v=Object.entries(stat);console.log('phase',s.phase,'players',s.players.length,'log',s.log.join('; ').slice(0,200));console.log('peak msg/s host',stat['host-1'].peak,'phones max',Math.max(...v.filter(([k])=>k!=='host-1').map(([,x])=>x.peak)),'largest msg',Math.max(...v.map(([,x])=>x.max)),'KB/s down per phone',(stat['bot-3'].b/48/1024).toFixed(1));process.exit(0);},50000);
