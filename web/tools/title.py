import asyncio, sys
from playwright.async_api import async_playwright
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); await route.setup(pg)
        await pg.goto('http://localhost:8765/index.html'); await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=180000)
        await pg.wait_for_timeout(2500); await pg.screenshot(path='/tmp/title.png')
        print(await pg.evaluate("(()=>{const a=document.querySelector('a.donate'); const r=a.getBoundingClientRect(); return [a.href, r.top|0, r.bottom|0, innerHeight]})()"))
        await b.close()
asyncio.run(main())
