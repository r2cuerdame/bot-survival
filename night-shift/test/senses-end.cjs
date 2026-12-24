const http=require('http'),fs=require('fs'),path=require('path'),pw=require(process.env.PLAYWRIGHT||'playwright');
const [W='390',H='844',marks='0',root=path.resolve(__dirname,'../..')]=process.argv.slice(2);let worst=0;
const T={'.html':'text/html','.js':'text/javascript','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp'};
(async()=>{const srv=http.createServer((q,r)=>{let f=path.join(root,path.normalize(decodeURIComponent(q.url.split('?')[0])));if(f.endsWith(path.sep))f+='index.html';fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'Content-Type':T[path.extname(f)]||'application/octet-stream'});r.end(b)})});await new Promise(r=>srv.listen(20000+process.pid%20000,'127.0.0.1',r));
const b=await pw.chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=d3d11','--enable-gpu']});setTimeout(()=>{console.log('FAIL timeout');process.exit(1)},60000).unref();
const c=await b.newContext({viewport:{width:+W,height:+H},deviceScaleFactor:2,hasTouch:true,isMobile:true,locale:'ko-KR'}),p=await c.newPage(),cdp=await c.newCDPSession(p),errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{window.__nightShiftProbe=x=>{window.__p=x}});
await p.goto(`http://127.0.0.1:${srv.address().port}/night-shift/?v=4&qa=1&seed=77${process.env.RULE?'&rule='+process.env.RULE:''}`);await p.waitForFunction(()=>window.__p);await p.waitForTimeout(600);
const send=(t,pts)=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:pts}),at=async(x,y)=>{await send('touchStart',[{x,y}]);await p.waitForTimeout(40);await send('touchEnd',[])};
const mid=k=>p.evaluate(([k])=>{const l=__p.layout(),f=document.getElementById('frame').getBoundingClientRect(),z=f.width/l.W,r=k==='mon'?l.mon[1]:l[k];return[f.left+(r.x+r.w/2)*z,f.top+(r.y+(k==='mon'?14:r.h/2))*z]},[k]);
const m=()=>p.evaluate(()=>__p.state().mode);
const g=await p.locator('#go').boundingBox();await at(g.x+g.width/2,g.y+g.height/2);await p.waitForFunction(()=>__p.state().mode==='call',null,{timeout:15000});await p.waitForTimeout(250);
while(await m()==='call'){await at(+W/2,+H*.9);await p.waitForTimeout(210)}
for(let i=0;i<40&&await m()!=='play';i++){if(await m()==='call')await at(+W/2,+H*.9);await p.waitForTimeout(250)}if(await m()!=='play')throw new Error('not playing: '+await m());await p.waitForTimeout(800);
await p.evaluate((on)=>{const s=__p.state().shift;s.plan=[];s.noise=s.chore=1e9;if(on)s.marks={1:{raccoon:{to:5,t:s.time},rabbit:{to:3,t:s.time}}};window.__g=[];let l=0;const f=t=>{if(l)__g.push([l,t-l]);l=t;requestAnimationFrame(f)};requestAnimationFrame(f)},marks==='1');
// 새 프로필의 첫 완주: 끝나기 4초 전으로 옮겨, 끝나는 순간 앞뒤의 긴 프레임을 잰다
const end=async(name)=>{await p.evaluate(()=>{const s=__p.state().shift;s.plan=[];s.noise=s.chore=1e9;s.crew.forEach(a=>Object.assign(a,{task:null,state:'idle',at:0,rest:0}));s.time=86});await p.waitForTimeout(1500);await p.evaluate(()=>{__g.length=0});
await p.waitForFunction(()=>__p.state().mode!=='play',null,{timeout:20000});const over=await p.evaluate(()=>__p.state().shift.over),at=await p.evaluate(()=>performance.now());if(over!=='clear')throw new Error('ended by '+over+' '+await m());await p.waitForTimeout(6500);const r=await p.evaluate(()=>__g.splice(0)),long=r.filter(x=>x[1]>30).map(x=>`${(x[0]-at).toFixed(0)}:${x[1].toFixed(0)}`);if(name==='first')worst=Math.max(...r.map(x=>x[1]));return`${name} max ${Math.max(...r.map(x=>x[1])).toFixed(1)} over50 ${r.filter(x=>x[1]>50).length} [${long.join(' ')}] mode ${await m()}`};
const one=await end('first');const again=await p.locator('#again').isVisible().catch(()=>false);console.log(W,'marks',marks,one,'again button',again,errs.slice(0,2).join('|')||'-');await b.close();process.exit(errs.length?1:0)})().catch(e=>{console.log('FAIL',String(e).slice(0,300));process.exit(1)});
