import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src = readFileSync(new URL('./core/index.js',import.meta.url),'utf8');
const fn = name => src.match(new RegExp('function '+name+'\\([^]*?\\n}'))[0];
const db = new Map();
const ctx = vm.createContext({URL, LAST_CARD_KEY:'card', sessionStorage:{
  setItem:(k,v)=>db.set(k,v),getItem:k=>db.get(k)
},window:{location:{}},document:{title:'test'},log(){},tpHud(){},
resolveUserAgentMode:c=>c.userAgent,userscriptEngine:{getGlobalUserscriptsForPayload:()=>[]}});
const reuse=src.slice(src.indexOf('var lastCard = loadLastCard();'),src.indexOf("log('Session card origin mismatch"));
vm.runInContext(fn('saveLastCard')+'\n'+fn('loadLastCard')+'\nfunction restore(){var matchedCard=null;'+reuse+'}} return matchedCard;}',ctx);
const home='https://www.example.org/';
const card={url:home,id:'a',featureBundle:'adblock',userAgent:'desktop',textScale:'off',cssReset:false};
ctx.window.location.href=home;
ctx.saveLastCard(card);
assert.equal(ctx.loadLastCard().featureBundle,'adblock');
for(const url of ['about:blank','about:blank#tp=x','data:text/plain,test','']){
  ctx.window.location.href=url;
  ctx.saveLastCard({...card,url});
  ctx.saveLastCard({url,featureBundle:'default'});
  assert.equal(ctx.loadLastCard().url,home);
}
for(const url of [home+'video-1',home+'search/?q=x']){
  ctx.window.location.href=url;
  const c=ctx.restore();
  assert.equal(c.featureBundle,'adblock');
  assert.equal(c.cssReset,false);
  assert.equal(c.textScale,'off');
  assert.equal(c.id,'a');
}
for(const url of ['https://other.example.org/','http://www.example.org/','https://www.example.org:8443/']){
  ctx.window.location.href=url;
  assert.equal(ctx.restore(),null);
}
console.log('PASS: transient URLs, internal navigation, settings and origin isolation');
