/* Shared test setup: serves the game folder and a local PeerJS server. */
const http=require('http'),fs=require('fs'),path=require('path');
const {chromium,devices}=require('playwright');
const {PeerServer}=require('peer');
const ROOT=path.resolve(__dirname,'..');
const TYPES={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.wav':'audio/wav','.mp3':'audio/mpeg'};
function serve(root=ROOT){return new Promise(ok=>{const s=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith(path.sep))f+='index.html';
 fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;return r.end()}r.setHeader('content-type',TYPES[path.extname(f)]||'application/octet-stream');r.end(d)})});s.listen(0,()=>ok({url:'http://localhost:'+s.address().port+'/index.html',close:()=>s.close()}))})}
let failures=0,passes=0;
const check=(name,ok,info='')=>{ok?passes++:failures++;console.log((ok?'PASS ':'FAIL ')+name+(info?'  ['+info+']':''))};
const summary=()=>{console.log(`\n${passes} passed, ${failures} failed`);return failures};
const launch=()=>chromium.launch({args:['--disable-features=WebRtcHideLocalIpsWithMdns','--autoplay-policy=no-user-gesture-required']});
async function open(browser,url,{peerPort,context={viewport:{width:1280,height:900}},errors=[]}={}){
 const ctx=await browser.newContext(context);
 /* no internet in tests: block web fonts, and point rooms at the local signalling server */
 await ctx.route(/fonts\.(googleapis|gstatic)\.com/,r=>r.abort());
 if(peerPort)await ctx.route(/config\.js$/,r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(ROOT,'config.js'),'utf8')+`\nDF_CONFIG.peerServer={host:'localhost',port:${peerPort},path:'/',secure:false};DF_CONFIG.iceServers=[];`}));
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errors.push(m.text())});
 await page.goto(url);await page.waitForFunction(()=>window.DF_NET);return page}
module.exports={serve,check,summary,launch,open,devices,PeerServer,ROOT};
