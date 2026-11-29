import asyncio, sys
from playwright.async_api import async_playwright
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':800,'height':450}); await route.setup(pg)
        errs=[]; pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)+' '+str(e.stack)[:600])); pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in('error','warning') else None)
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_timeout(int(sys.argv[1]) if len(sys.argv)>1 else 25000)
        print(await pg.evaluate("window.__game ? __game.state : 'nogame'")); print('\n'.join(errs[:12]))
        await b.close()
asyncio.run(main())
