import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('dist');
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.glb':'model/gltf-binary','.woff2':'font/woff2','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server = http.createServer((req,res)=>{
  let u = decodeURIComponent(req.url.split('?')[0]); if(u==='/') u='/index.html';
  const f = path.join(root,u);
  fs.readFile(f,(e,d)=>{ if(e){res.writeHead(404);res.end('nf');} else {res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(d);} });
});
await new Promise(r=>server.listen(0,r));
const port = server.address().port;
const exe = process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: fs.existsSync(exe)?exe:undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] });
const errors = [];
const page = await browser.newPage({ viewport:{width:960,height:600} });
page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()); });
page.on('pageerror', e=>errors.push(String(e)));
await page.addInitScript(()=>{
  window.__fsCalls=[];
  Object.defineProperty(document,'fullscreenElement',{get:()=>window.__fsEl||null,configurable:true});
  Element.prototype.requestFullscreen=function(o){ window.__fsCalls.push('requestFullscreen:'+JSON.stringify(o||{})); window.__fsEl=document.documentElement; return Promise.resolve(); };
  document.exitFullscreen=function(){ window.__fsCalls.push('exitFullscreen'); window.__fsEl=null; return Promise.resolve(); };
  try{ Object.defineProperty(screen,'orientation',{value:{lock:(o)=>{window.__fsCalls.push('lock:'+o);return Promise.resolve();},unlock:()=>{window.__fsCalls.push('unlock');},type:'landscape-primary'},configurable:true}); }catch(e){}

  const season = new Date().toISOString().slice(0,7);
  localStorage.setItem('el-profile-v1', JSON.stringify({
    xp:4000, matches:40, losses:10, bestCombo:9, reactions:5,
    fav:{water:20,earth:5,fire:5,air:5,spirit:5},
    mastery:{water:2400,earth:800,fire:800,air:800,spirit:800},
    endings:{}, story:{ch1Done:true,ch2Best:0,ch2Done:false,ch3Best:0,ch3Done:false},
    survivalBest:3, trials:{}, rushBest:0, rushBestTime:0, rushClears:0,
    rank:{points:680, season, promoTarget:0, promoWins:0, promoLosses:0, best:680, seasonBest:680},
  }));
  localStorage.setItem('el-settings-v2', JSON.stringify({tutorialSeen:true}));
  localStorage.setItem('el-setup-v1', JSON.stringify({playerEl:'water',opponentChoice:'fire',userDifficulty:'normal',mode:'duel',selectedMap:'balance',skinVariant:'0'}));
});
await page.goto(`http://127.0.0.1:${port}/`, {waitUntil:'load'});
await page.waitForFunction(()=>window.__game && document.querySelector('#heroPlay'), null, {timeout:90000});
await page.waitForTimeout(2500);
console.log('HERO', JSON.stringify(await page.evaluate(()=>({
  demoBtn: !!document.getElementById('heroDemo'),
  profile: document.getElementById('heroPTitle')?.innerText,
  rank: window.__game.rank,
}))));
await page.screenshot({path:'screenshots/r16-hero.png',timeout:90000});
await page.evaluate(()=>{ if (window.__game.demoMode) window.__game.exitDemo(); else document.getElementById('heroPlay').click(); });
await page.waitForTimeout(1200);
await page.evaluate(()=>document.getElementById('rankPanel').scrollIntoView({block:'center'}));
await page.waitForTimeout(600);
await page.screenshot({path:'screenshots/r16-rank.png',timeout:90000});
console.log('RANK_PANEL', JSON.stringify(await page.evaluate(()=>document.getElementById('rankPanel')?.innerText.slice(0,300))));
// promotion series: win crosses 700 -> promo, then 2 wins promote
console.log('RANK1', JSON.stringify(await page.evaluate(()=>({msg:window.__game.awardRank(true), rank:window.__game.rank}))));
console.log('RANK2', JSON.stringify(await page.evaluate(()=>({msg:window.__game.awardRank(true), rank:window.__game.rank}))));
console.log('RANK3', JSON.stringify(await page.evaluate(()=>({msg:window.__game.awardRank(true), rank:window.__game.rank}))));
// loadout panel + set B/B
await page.evaluate(()=>document.getElementById('loadoutPanel').scrollIntoView({block:'center'}));
await page.waitForTimeout(500);
await page.screenshot({path:'screenshots/r16-loadout.png',timeout:90000});
console.log('LOADOUT', JSON.stringify(await page.evaluate(()=>{
  const g=window.__game;
  g.setLoadout('water',{spec:'B',sub:'B'});
  return {loadouts:g.loadouts.water, panel:document.getElementById('loadoutPanel')?.innerText.slice(0,220)};
})));
// arena editor screenshot + preset code roundtrip
await page.evaluate(()=>document.getElementById('arenaEditorPanel').scrollIntoView({block:'center'}));
await page.waitForTimeout(500);
await page.screenshot({path:'screenshots/r16-arena-editor.png',timeout:90000});
console.log('ARENA_CODE', JSON.stringify(await page.evaluate(()=>{
  const g=window.__game;
  g.setArenaCustom({enabled:true,base:'balance',pillars:false,pool:true,crates:false,weather:'storm',tod:'night'});
  const code=g.arenaCustom.code;
  return {code, parsed:g.parseArenaCode(code), bad:g.parseArenaCode('EL16-%%%')};
})));
// start duel, verify loadout B special cost/cooldown + sub B cost
console.log('PRESTART', JSON.stringify(await page.evaluate(()=>({phase:window.__game.state().phase,demo:window.__game.demoMode,mode:window.__game.mode}))));
await page.evaluate(()=>{ if(window.__game.demoMode) window.__game.exitDemo(); window.__game.setMode('duel'); document.getElementById('startBtn').click(); });
await page.waitForFunction(()=>['vs','intro','fight'].includes(window.__game.state().phase), null, {timeout:300000});
await page.evaluate(()=>window.__game.skipVS());
await page.waitForFunction(()=>window.__game.state().phase==='fight', null, {timeout:300000});
await page.waitForTimeout(800);
console.log('VARIANT_SPEC', JSON.stringify(await page.evaluate(()=>{
  const g=window.__game, p=g.player;
  p.energy=100; p.cooldowns.special=0; p.castLock=0; p.chainCount=0;
  const before=p.energy; g.castSpecial(p,g.enemy);
  return {loadSpec:p.loadSpec, cost:before-p.energy, cd:p.cooldowns.special, variantDmg:p.variantDmg};
})));
await page.waitForTimeout(900);
console.log('VARIANT_SUB', JSON.stringify(await page.evaluate(()=>{
  const g=window.__game, p=g.player;
  p.energy=100; p.cooldowns.sub=0; p.cooldowns.special=0; p.castLock=0; p.chainCount=2; p.chainTimer=2;
  const before=p.energy; g.castSpecial(p,g.enemy);
  return {loadSub:p.loadSub, cost:before-p.energy, cdSub:p.cooldowns.sub, variantDmg:p.variantDmg};
})));
console.log('FULLSCREEN', JSON.stringify(await page.evaluate(()=>({calls:window.__fsCalls, fs:window.__game.fsState}))));
await page.setViewportSize({width:844,height:390});
await page.waitForTimeout(900);
await page.screenshot({path:'screenshots/r16-landscape.png',timeout:90000});
console.log('LANDSCAPE', JSON.stringify(await page.evaluate(()=>({w:innerWidth,h:innerHeight,canvas:[document.querySelector('canvas')?.width,document.querySelector('canvas')?.height]}))));
await page.setViewportSize({width:960,height:600});
console.log('INPUT_FEEL', JSON.stringify(await page.evaluate(async ()=>{
  const g=window.__game; g.queueAction('light');
  await new Promise(r=>setTimeout(r,600));
  return g.inputFeel;
})));
// versus with custom arena: pillars/crates off, pool on, storm+night
await page.evaluate(()=>{ const g=window.__game; g.backToSelect(); g.setMode('versus'); });
await page.waitForTimeout(800);
await page.evaluate(()=>document.getElementById('startBtn').click());
await page.waitForFunction(()=>['vs','intro','fight'].includes(window.__game.state().phase), null, {timeout:300000});
await page.evaluate(()=>window.__game.skipVS());
await page.waitForFunction(()=>window.__game.state().phase==='fight', null, {timeout:300000});
await page.waitForTimeout(800);
console.log('CUSTOM_ARENA', JSON.stringify(await page.evaluate(()=>({
  pillars:window.__game.pillars, pool:window.__game.pool, weather:window.__game.weather,
}))));
await page.screenshot({path:'screenshots/r16-custom-arena.png',timeout:90000});
// demo mode
await page.evaluate(()=>{ window.__game.backToSelect(); });
await page.waitForTimeout(800);
await page.evaluate(()=>window.__game.startDemo());
await page.waitForFunction(()=>window.__game.state().phase==='fight', null, {timeout:300000});
await page.waitForTimeout(2500);
console.log('DEMO', JSON.stringify(await page.evaluate(()=>({
  demo:window.__game.demoMode, state:window.__game.state(),
  hudHidden:document.getElementById('hud').classList.contains('hidden'),
  demoBar:!document.getElementById('demoBar').classList.contains('hidden'),
  pHp:Math.round(window.__game.player.hp), eHp:Math.round(window.__game.enemy.hp),
}))));
await page.screenshot({path:'screenshots/r16-demo.png',timeout:90000});
await page.evaluate(()=>window.__game.exitDemo());
await page.waitForTimeout(600);
console.log('DEMO_EXIT', JSON.stringify(await page.evaluate(()=>({demo:window.__game.demoMode, phase:window.__game.state().phase}))));
console.log('FS_TOGGLE', JSON.stringify(await page.evaluate(()=>{
  document.getElementById('setFsLandscape').click();
  const off=JSON.parse(localStorage.getItem('el-settings-v2')).fsLandscape;
  document.getElementById('setFsLandscape').click();
  const on=JSON.parse(localStorage.getItem('el-settings-v2')).fsLandscape;
  return {off,on,calls:window.__fsCalls};
})));
console.log('ERRORS', JSON.stringify(errors));
await browser.close(); server.close();
