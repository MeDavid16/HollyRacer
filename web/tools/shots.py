# Screenshot every track at two points on the lap (phone-sized, landscape). Usage: shots.py [prefix] [tracks]
import asyncio, sys
from playwright.async_api import async_playwright
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import route
PRE = sys.argv[1] if len(sys.argv) > 1 else 'before'
TR = [int(x) for x in sys.argv[2].split(',')] if len(sys.argv) > 2 else list(range(25))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':440}); await route.setup(pg)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=120000)
        for t in TR:
            await pg.evaluate(f"__game.autopilot=true; __game.start({t}, 0, 'quick', 100)")
            await pg.wait_for_function('__game.state==="intro"', timeout=60000)
            await pg.evaluate("__game.skipIntro(); __game.simulate(4.2,1/30); __game.simulate(9,1/30)")
            await pg.wait_for_timeout(300); await pg.screenshot(path=f'/tmp/{PRE}_{t:02d}a.png')
            await pg.evaluate("__game.simulate(25,1/30)"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'/tmp/{PRE}_{t:02d}b.png')
            await pg.evaluate("__game.ACT.menu()")
        print('errors', errs[:5])
        await b.close()
asyncio.run(main())
