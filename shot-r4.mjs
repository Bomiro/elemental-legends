import { chromium } from 'playwright-core';
import { spawn } from 'child_process';
const server=spawn('python3',['-m','http.server','8954','--directory','dist'],{cwd:process.cwd()});
await new Promise(r=>setTimeout(r,800));
const exe=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell';
const browser=await chromium.launch({executablePath:exe,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']});
const errors=[];
const ctx=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:0.75});
const page=await ctx.newPage();
page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.addInitScript(()=>{localStorage.setItem('el-settings-v2',JSON.stringify({bloom:false,tutorialSeen:true,lockOn:true,btnScale:1.3,showFps:true}));
localStorage.setItem('el-wins','6');
localStorage.setItem('el-achievements',JSON.stringify({firstWin:'2026-12-20',combo10:'2026-12-20'}));
localStorage.setItem('el-stats',JSON.stringify({parries:4,arenas:['balance','water','fire'],dailyStreak:2,lastDaily:new Date(Date.now()-86400000).toDateString()}));});
await page.goto('http://localhost:8954/',{waitUntil:'domcontentloaded',timeout:90000});
await page.waitForFunction(()=>window.__game&&document.getElementById('loading').classList.contains('hidden'),null,{timeout:60000});
await page.waitForTimeout(1200);
console.log('unlockText',await page.evaluate(()=>document.getElementById('unlockText').textContent));
console.log('manifest',await page.evaluate(()=>document.querySelector('link[rel=manifest]')?.getAttribute('href')));
console.log('og',await page.evaluate(()=>document.querySelector('meta[property="og:image"]')?.getAttribute('content')));
await page.screenshot({path:'screenshots/r4-select-desktop.png'});
await page.click('#achBtn'); await page.waitForTimeout(500);
console.log('achCount',await page.evaluate(()=>document.getElementById('achCount').textContent));
await page.screenshot({path:'screenshots/r4-achievements.png'});
await page.click('#achClose');
await page.evaluate(()=>window.__game.setQuality(0));
// story full run with dialogue skip each stage
await page.evaluate(()=>{const g=window.__game;g.setMode('story');g.setPlayerEl('water');g.setTimeScale(5);void g.startMatch();});
for(let stage=0;stage<4;stage++){
  await page.waitForFunction(()=>!document.getElementById('storyOverlay').classList.contains('hidden'),null,{timeout:90000});
  console.log('dialogue',stage,await page.evaluate(()=>document.getElementById('storyName').textContent+' | '+document.getElementById('storyText').textContent.slice(0,40)));
  if(stage===0) await page.screenshot({path:'screenshots/r4-story-dialogue.png'});
  if(stage===3) await page.screenshot({path:'screenshots/r4-boss-dialogue.png'});
  await page.click('#storySkip');
  for(let round=0;round<2;round++){
    await page.waitForFunction(()=>window.__game.phase==='fight',null,{timeout:90000});
    await page.evaluate(()=>window.__game.forceKO());
    await page.waitForFunction(()=>window.__game.phase!=='fight',null,{timeout:90000});
  }
  await page.waitForFunction(()=>window.__game.phase==='matchEnd',null,{timeout:90000});
  console.log('storyStageDone',stage,await page.evaluate(()=>window.__game.ladderStage));
  if(stage<3) await page.evaluate(()=>{void window.__game.startMatch();});
}
console.log('storyEnd',await page.evaluate(()=>document.getElementById('endSub').textContent));
console.log('achAfterStory',await page.evaluate(()=>JSON.stringify(window.__game.achievements)));
// daily win -> streak 3 achievement
await page.evaluate(()=>{const g=window.__game;g.setMode('daily');void g.startMatch();});
for(let round=0;round<2;round++){
  await page.waitForFunction(()=>window.__game.phase==='fight',null,{timeout:90000});
  await page.evaluate(()=>window.__game.forceKO());
  await page.waitForFunction(()=>window.__game.phase!=='fight',null,{timeout:90000});
}
await page.waitForFunction(()=>window.__game.phase==='matchEnd',null,{timeout:90000});
console.log('dailyEnd',await page.evaluate(()=>document.getElementById('endSub').textContent));
console.log('dailyStreak',await page.evaluate(()=>window.__game.lifeStats.dailyStreak), await page.evaluate(()=>JSON.stringify(window.__game.achievements)));
// survival wave advance
await page.evaluate(()=>{const g=window.__game;g.setMode('survival');void g.startMatch();});
await page.waitForFunction(()=>window.__game.phase==='fight',null,{timeout:90000});
await page.evaluate(()=>window.__game.forceKO());
await page.waitForFunction(()=>window.__game.survivalWave>=2,null,{timeout:90000});
console.log('survivalWave',await page.evaluate(()=>window.__game.survivalWave));
console.log('arenasVisited',await page.evaluate(()=>JSON.stringify(window.__game.lifeStats.arenas)));
console.log('fpsVisible',await page.evaluate(()=>!document.getElementById('fpsCounter').classList.contains('hidden')+':'+document.getElementById('fpsCounter').textContent));
// offline reload via SW
await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
await page.waitForTimeout(1500);
await ctx.setOffline(true);
await page.reload({waitUntil:'domcontentloaded',timeout:60000}).catch(e=>console.log('offlineReloadErr',e.message.slice(0,80)));
await page.waitForTimeout(2500);
console.log('offlineTitle',await page.evaluate(()=>document.title+' | selectHidden='+document.getElementById('select').classList.contains('hidden')+' loadingHidden='+document.getElementById('loading').classList.contains('hidden')));
await ctx.setOffline(false);
console.log('ERRORS',JSON.stringify(errors.slice(0,8)));
await ctx.close();
// portrait select + fight
const ctx2=await browser.newContext({viewport:{width:390,height:780},deviceScaleFactor:0.8,isMobile:true,hasTouch:true});
const p2=await ctx2.newPage(); const err2=[];
p2.on('pageerror',e=>err2.push(e.message)); p2.on('console',m=>{if(m.type()==='error')err2.push(m.text())});
await p2.addInitScript(()=>{localStorage.setItem('el-settings-v2',JSON.stringify({bloom:false,tutorialSeen:true,bigHud:true}));localStorage.setItem('el-wins','6');});
await p2.goto('http://localhost:8954/',{waitUntil:'domcontentloaded',timeout:90000});
await p2.waitForFunction(()=>window.__game&&document.getElementById('loading').classList.contains('hidden'),null,{timeout:60000});
await p2.waitForTimeout(900);
await p2.screenshot({path:'screenshots/r4-select-portrait.png'});
await p2.evaluate(()=>{const g=window.__game;g.setQuality(0);g.setMode('duel');g.setSelectedMap('water');void g.startMatch();});
await p2.waitForFunction(()=>window.__game.phase==='fight',null,{timeout:90000});
await p2.waitForTimeout(1500);
await p2.screenshot({path:'screenshots/r4-fight-portrait-water.png'});
console.log('portraitErrors',JSON.stringify(err2.slice(0,5)));
await browser.close(); server.kill();
