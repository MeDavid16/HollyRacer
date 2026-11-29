import asyncio, sys, json
from playwright.async_api import async_playwright
import sys as _s; _s.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); import route
async def main():
    tracks = [int(x) for x in sys.argv[1].split(',')]
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':540})
        await route.setup(pg)
        errs=[]
        pg.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate("localStorage.setItem('lrgp_settings', JSON.stringify({quality:'low'}))")
        await pg.reload()
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=120000)
        for t in tracks:
            await pg.evaluate(f"__game.autopilot=true; __game.start({t}, {t%8}, 'quick', 150)")
            await pg.wait_for_function('__game.state==="intro"', timeout=60000)
            res = await pg.evaluate("""(()=>{const g=__game; g.skipIntro(); g.simulate(4.2,1/30);
              const r=g.race, log=[]; let t=0; const N=g.world.S.N; let maxProj=0, items={};
              while(g.state!=='results' && t<300){ g.simulate(1,1/30); t+=1; maxProj=Math.max(maxProj, r.proj.length+r.traps.length);
                r.karts.forEach(k=>{ if(k.item) items[k.item]=(items[k.item]||0)+1; });
                if(t%30==0) log.push(r.karts.map(k=>k.lap+':'+(k.idx/N).toFixed(2)+':'+k.speed.toFixed(0)).join(' ')); }
              return {track:g.world.track.id, state:g.state, raceTime:r.time.toFixed(1), order:r.finishOrder.map(k=>k.rc.name+(k.isPlayer?'*':'')+' '+k.finishTime.toFixed(1)), log, maxProj, items}; })()""")
            print(json.dumps(res))
            await pg.evaluate("__game.ACT.menu()")
        print('\n'.join(errs[:20]))
        await b.close()
asyncio.run(main())
