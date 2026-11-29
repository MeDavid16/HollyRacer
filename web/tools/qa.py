import asyncio, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); await route.setup(pg)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'ERR_FAILED' not in m.text else None)
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate("localStorage.clear(); localStorage.setItem('lrgp_settings', JSON.stringify({quality:'low'}))"); await pg.reload()
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=180000)
        out={}
        # locked card visible
        await pg.click('button[data-m=quick]'); await pg.click('.trk >> nth=0'); await pg.wait_for_timeout(300)
        out['locked_card'] = await pg.evaluate("document.querySelectorAll('.rc.locked').length")
        await pg.click('.rc.locked'); await pg.wait_for_timeout(200); out['locked_notice'] = await pg.evaluate("document.querySelector('#notice').textContent")
        await pg.click('[data-back]'); await pg.click('[data-back]'); await pg.wait_for_timeout(300)
        # type HOLLY on title
        await pg.keyboard.type('holly'); await pg.wait_for_timeout(400)
        out['unlock_notice'] = await pg.evaluate("document.querySelector('#notice').textContent")
        out['title_footer'] = await pg.evaluate("document.querySelector('.berrybar').textContent")
        # GP race 1 with Holly unlocked; berry pickup by teleport
        await pg.evaluate("__game.start(0, 8, 'gp', 150)")
        await pg.wait_for_function('__game.state==="intro"', timeout=60000)
        out['field'] = await pg.evaluate("__game.race.karts.map(k=>k.rc.name)")
        out['berry'] = await pg.evaluate("""(()=>{const g=__game; g.skipIntro(); g.simulate(4.2,1/30); const b=g.world.berries[0]; const k=g.race.player; k.pos.set(b.x,0,b.z); k.idx=__game.world.S.N? (()=>{const S=g.world.S;let bi=0,bd=1e18;for(let i=0;i<S.N;i++){const d=(S.px[i]-b.x)**2+(S.pz[i]-b.z)**2;if(d<bd){bd=d;bi=i}}return bi})():0; g.simulate(0.05,1/30); return [b.found, JSON.parse(localStorage.getItem('lrgp_berries')||'[]'), document.querySelector('#toast').textContent]})()""")
        # pause + resume + restart
        await pg.keyboard.press('Escape'); out['paused']=await pg.evaluate("__game.state")
        await pg.click('#pRestart'); await pg.wait_for_function('__game.state==="intro"', timeout=60000); out['restart']=await pg.evaluate("__game.state")
        await pg.evaluate("__game.autopilot=true; __game.skipIntro(); __game.simulate(4.2,1/30); __game.simulate(400,1/30)")
        out['gp_results']= await pg.evaluate("[__game.state, document.querySelector('#menu h2').textContent]")
        # time trial
        await pg.evaluate("__game.ACT.menu()"); await pg.wait_for_timeout(500)
        await pg.evaluate("__game.start(1, 8, 'tt', 100)"); await pg.wait_for_function('__game.state==="intro"', timeout=60000)
        out['tt_karts']= await pg.evaluate("__game.race.karts.length")
        await pg.evaluate("__game.autopilot=true; __game.skipIntro(); __game.simulate(4.2,1/30); __game.simulate(400,1/30)")
        out['tt_result']= await pg.evaluate("document.querySelector('#menu .results').innerText.slice(0,200)")
        print(json.dumps(out, ensure_ascii=False, indent=1)); print('ERRORS', errs)
        await b.close()
asyncio.run(main())
