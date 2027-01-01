// Opens /g/ on that server, checks menu and first map: NODE_PATH=$(npm root -g) node conditionals-package-check.cjs <port> <tag> <width> <height> [folder for captures]
const {chromium}=require(process.env.NODE_PATH+'/playwright');const [,,port,tag,w,h]=process.argv;
(async()=>{const S=(process.argv[6]||'.')+'/';
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await (await b.newContext({viewport:{width:+w,height:+h}})).newPage();const e=[];
p.on('pageerror',x=>e.push('E '+x.message.slice(0,90)+' @ '+(x.stack||'').split('\n').slice(1,5).join(' | ')));p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|GL Driver/.test(m.text())&&e.push(m.type()+' '+m.text().slice(0,220)));p.on('response',r=>r.status()>399&&e.push(r.status()+' '+r.url()));
await p.goto(`http://localhost:${port}/g/index.html`);await p.locator('[data-testid="play"]').waitFor({timeout:30000});await p.waitForTimeout(1200);await p.screenshot({path:S+`t-${tag}-menu.png`});
console.log(tag,await p.evaluate(()=>[...document.querySelectorAll('.cnd-nameplate h1 span')].map(s=>{const r=s.getBoundingClientRect(),q=s.closest('.cnd-nameplate').getBoundingClientRect();return [s.textContent,Math.round(r.left-q.left),Math.round(q.right-r.right),s.scrollWidth>s.clientWidth+1]})));
const t=s=>p.evaluate(s=>document.querySelector(s)?.click(),s);await t('[data-testid="play"]');await p.waitForTimeout(500);await t('[data-level="easy"]');
await p.waitForFunction(()=>window.__cndScene,null,{timeout:45000}).catch(()=>e.push('no __cndScene'));await p.waitForTimeout(4000);await p.screenshot({path:S+`t-${tag}-juego.png`,timeout:60000});
console.log(tag,e);await b.close()})().catch(x=>{console.log(tag,x.message);process.exit(1)})
