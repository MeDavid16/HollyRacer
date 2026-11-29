import asyncio, sys, json
from playwright.async_api import async_playwright
import sys as _s; _s.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        await route.setup(pg)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        pg.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type in ('error',) else None)
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate("localStorage.setItem('lrgp_settings', JSON.stringify({quality:'high'}))"); await pg.reload()
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=120000)
        await pg.click('button[data-m=gp]'); await pg.wait_for_timeout(400); await pg.screenshot(path='/tmp/u_cup.png')
        await pg.click('.cup.c1'); await pg.wait_for_timeout(2500); await pg.screenshot(path='/tmp/u_racer.png')
        await pg.click('.rc >> nth=4'); await pg.wait_for_timeout(2000); await pg.screenshot(path='/tmp/u_racer2.png')
        await pg.click('.go'); await pg.wait_for_function('__game.state==="intro"', timeout=60000)
        await pg.wait_for_timeout(1500); await pg.screenshot(path='/tmp/u_intro.png')
        await pg.evaluate("__game.autopilot=true; __game.skipIntro(); __game.simulate(4.2,1/30); __game.simulate(400,1/30)")
        await pg.wait_for_timeout(1500); await pg.screenshot(path='/tmp/u_results.png')
        print(await pg.evaluate("__game.state"))
        await pg.click('button[data-a=next]'); await pg.wait_for_function('__game.state==="intro"', timeout=60000)
        await pg.evaluate("__game.skipIntro(); __game.simulate(5,1/30)"); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/u_pause.png')
        await pg.click('#pSettings'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/u_psettings.png')
        await pg.click('#pauseInner button[data-back]'); await pg.click('#pQuit'); await pg.wait_for_timeout(1500)
        await pg.click('button[data-a=howto]'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/u_howto.png')
        print(errs)
        await b.close()
asyncio.run(main())
