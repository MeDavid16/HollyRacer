import asyncio, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
# usage: view.py track:mode[,track:mode]  mode=sea|chase|top
async def main():
    jobs=[x.split(':') for x in sys.argv[1].split(',')]
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); await route.setup(pg)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate("localStorage.setItem('lrgp_settings', JSON.stringify({quality:'high'}))"); await pg.reload()
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=180000)
        for t,mode in jobs:
            await pg.evaluate(f"__game.autopilot=true; __game.start({t}, 0, 'quick', 150)"); await pg.wait_for_function('__game.state==="intro"', timeout=60000)
            r = await pg.evaluate("""(mode)=>{const g=__game; g.skipIntro(); g.simulate(14,1/30); const w=g.world, k=g.race.player.pos, bb=w.S.bbox, cx=(bb.minx+bb.maxx)/2, cz=(bb.minz+bb.maxz)/2;
              if(mode==='sea'&&w.coast){const a=w.coast.ang, r=w.coast.r0-120; window.__camOv=[cx+Math.cos(a)*r, 30, cz+Math.sin(a)*r, cx+Math.cos(a)*(r+800), 4, cz+Math.sin(a)*(r+800)];}
              else if(mode==='top'){const h=g.race.player.h; window.__camOv=[k.x-Math.sin(h)*10, 9, k.z-Math.cos(h)*10, k.x+Math.sin(h)*12, 0, k.z+Math.cos(h)*12];}
              else window.__camOv=null; return [mode, !!w.coast]; }""", mode)
            await pg.wait_for_timeout(1800); await pg.screenshot(path=f'/tmp/v{t}{mode}.png'); print(t, r)
            await pg.evaluate("window.__camOv=null; __game.ACT.quit()")
        print(errs); await b.close()
asyncio.run(main())
