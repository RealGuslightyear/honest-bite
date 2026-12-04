const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'..'); const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/json'};
const srv=http.createServer((q,r)=>{let f=path.join(root,q.url.split('?')[0]);if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':types[path.extname(f)]||'x'});r.end(d);});}).listen(8766);
(async()=>{
  const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture='+__dirname+'/ean.y4m']});
  const ctx=await b.newContext({permissions:['camera']}); const page=await ctx.newPage();
  await page.route('https://world.openfoodfacts.org/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({status:1,product:{code:'5449000000996',product_name:'Coca-Cola',nutriscore_grade:'e',nova_group:4}})}));
  await page.addInitScript(()=>{localStorage.setItem('fc.introSeen','true'); if(window.FORCE_ZXING) {}});
  for (const mode of ['native','zxing']) {
    if (mode==='zxing') await page.addInitScript(()=>{ delete window.BarcodeDetector; });
    await page.goto('http://localhost:8766/#/'); await page.evaluate(()=>localStorage.removeItem('fc.camOk'));
    await page.reload();
    console.log(mode,'BarcodeDetector present:',await page.evaluate(()=>'BarcodeDetector' in window));
    await page.click('#startCam');
    try { await page.waitForFunction(()=>location.hash.startsWith('#/p/'),null,{timeout:15000}); console.log(mode,'scanned ->',await page.evaluate(()=>location.hash)); }
    catch(e){ console.log(mode,'no scan', await page.textContent('#view')); }
  }
  await b.close(); srv.close();
})();
