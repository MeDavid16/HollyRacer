import asyncio, sys, json
from playwright.async_api import async_playwright
import sys as _s; _s.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        await route.setup(pg)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate("localStorage.setItem('lrgp_settings', JSON.stringify({quality:'low'}))"); await pg.reload()
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=120000)
        for t in [10,12,15,16,19,20,22,24]:
            await pg.evaluate(f"__game.autopilot=true; __game.start({t}, 0, 'quick', 150)")
            await pg.wait_for_function('__game.state==="intro"', timeout=60000)
            info = await pg.evaluate("""(()=>{const g=__game; g.skipIntro(); g.simulate(4.2,1/30); let mx=0,tr=0; const t0=performance.now(); let worst=0;
              for(let i=0;i<20;i++){ const a=performance.now(); g.simulate(0.5,1/30); const b=performance.now(); g.render(); worst=Math.max(worst,(b-a)/15); mx=Math.max(mx,g.renderer.info.render.calls); tr=Math.max(tr,g.renderer.info.render.triangles);} 
              return {track:g.world.track.id, calls:mx, tris:tr, simMsPerFrame:worst.toFixed(2)} })()""")
            print(json.dumps(info))
            await pg.evaluate("__game.ACT.menu()")
        print(errs)
        await b.close()
asyncio.run(main())
