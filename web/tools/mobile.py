import asyncio, sys, json
from playwright.async_api import async_playwright
import sys as _s; _s.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width':844,'height':390}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = await ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await route.setup(pg)
        await pg.goto('http://localhost:8765/index.html')
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=120000)
        await pg.wait_for_timeout(800); await pg.screenshot(path='/tmp/m_title.png')
        await pg.tap('button[data-m=quick]'); await pg.wait_for_timeout(300); await pg.tap('.trk >> nth=1'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/tmp/m_racer.png')
        await pg.tap('.go'); await pg.wait_for_function('__game.state==="intro"', timeout=60000)
        await pg.evaluate("__game.skipIntro(); __game.autopilot=true; __game.simulate(4.2,1/30); __game.simulate(6,1/30); __game.autopilot=false;")
        await pg.wait_for_timeout(800); await pg.screenshot(path='/tmp/m_race.png')
        # tap-and-hold right + drift
        print(await pg.evaluate("[__game.state, document.querySelector('#touch').hidden]"), errs)
        await b.close()
asyncio.run(main())
