import asyncio, sys, json
from playwright.async_api import async_playwright
sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    tracks=[int(x) for x in sys.argv[1].split(',')]
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':1280,'height':720}); await route.setup(pg)
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate("localStorage.setItem('lrgp_settings', JSON.stringify({quality:'high'}))"); await pg.reload()
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=180000)
        for t in tracks:
            await pg.evaluate(f"__game.autopilot=true; __game.start({t}, 0, 'quick', 150)"); await pg.wait_for_function('__game.state==="intro"', timeout=60000)
            r = await pg.evaluate("""(()=>{const g=__game; g.skipIntro(); g.simulate(4.2,1/30); const fo=g.world.flyover; fo.next=0; g.simulate(1/30,1/30);
              // simulate until craft is near the middle of its pass
              for(let i=0;i<600 && fo.active && fo.t < fo.dur*0.5; i++) g.simulate(1/30,1/30);
              g.togglePause(); document.querySelector('#pause').hidden=true;
              const c=g.camera, cp=fo.root.children[0].position; const k=g.race.player.pos; c.position.set(k.x, 6, k.z); c.lookAt(cp.x, cp.y, cp.z); c.fov=55; c.updateProjectionMatrix();
              return [fo.cfg.v, fo.active, cp.toArray().map(v=>v|0)]; })()""")
            await pg.wait_for_timeout(1500); await pg.screenshot(path=f'/tmp/f{t}.png'); print(t, r)
            await pg.evaluate("__game.ACT.quit()")
        print(errs); await b.close()
asyncio.run(main())
