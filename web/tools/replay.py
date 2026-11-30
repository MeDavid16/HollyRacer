# Replayability QA: daily challenge, TT ghost save + playback, mirror race, GP trophy, sticker book.
import asyncio, sys, json, os
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import route
RUN = """(async () => { const g = __game; g.skipIntro(); g.simulate(4.2, 1/30); let t = 0; while (g.state !== 'results' && t < 320) { g.simulate(1, 1/30); t++; } return g.state; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':960,'height':540}); await route.setup(pg)
        errs = []; pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        await pg.goto('http://localhost:8765/index.html')
        await pg.evaluate("localStorage.clear(); localStorage.setItem('lrgp_settings', JSON.stringify({quality:'low'}))"); await pg.reload()
        await pg.wait_for_function('window.__game && window.__game.state==="menu"', timeout=120000)
        out = {}
        async def race(js):
            await pg.evaluate(js); await pg.wait_for_function('__game.state==="intro"', timeout=60000); return await pg.evaluate(RUN)
        # daily
        await pg.evaluate("__game.autopilot = true")
        out['daily_state'] = await race("__game.ACT.daily()")
        out['daily'] = await pg.evaluate("({ cfg: __game.race.cfg.daily.goal.id, ok: __game.race.dailyOk, saved: localStorage.getItem('lrgp_daily'), text: document.querySelector('.dailyres') && document.querySelector('.dailyres').textContent })")
        await pg.evaluate("__game.ACT.menu()")
        # TT twice -> ghost
        out['tt1'] = await race("__game.startCfg({ mode: 'tt', track: 2, racer: 1, cc: 100, mirror: false })")
        out['ghost_saved'] = await pg.evaluate("(() => { const g = JSON.parse(localStorage.getItem('lrgp_ghost_fuji') || 'null'); return g && { t: g.t, n: g.d.length, bytes: localStorage.getItem('lrgp_ghost_fuji').length }; })()")
        await pg.evaluate("__game.ACT.menu()")
        await pg.evaluate("__game.startCfg({ mode: 'tt', track: 2, racer: 1, cc: 100, mirror: false })"); await pg.wait_for_function('__game.state==="intro"', timeout=60000)
        out['ghost_run'] = await pg.evaluate("""(() => { const g = __game; g.skipIntro(); g.simulate(4.2, 1/30); g.simulate(20, 1/30); const G = g.race.ghost, p = g.race.player; return G ? { vis: G.m.root.visible, dist: Math.hypot(G.m.root.position.x - p.pos.x, G.m.root.position.z - p.pos.z).toFixed(1), y: G.m.root.position.y.toFixed(1) } : null; })()""")
        g = await pg.evaluate("(async () => { const g = __game; let t = 0; while (g.state !== 'results' && t < 320) { g.simulate(1, 1/30); t++; } return document.querySelector('.dailyres') && document.querySelector('.dailyres').textContent; })()")
        out['ghost_result'] = g
        await pg.evaluate("__game.ACT.menu()")
        # mirror quick race
        out['mirror_state'] = await race("__game.startCfg({ mode: 'quick', track: 6, racer: 2, cc: 150, mirror: true })")
        out['mirror'] = await pg.evaluate("({ m: __game.world.mirror, x0: __game.world.track.pts[1][0], orig: TRACKS[6].pts[1][0], order: __game.race.finishOrder.length })")
        await pg.evaluate("__game.ACT.menu()")
        # GP: 5 races of cup 0
        await pg.evaluate("__game.ACT.mode({ m: 'gp' }); __game.ACT.cup({ i: '0' }); __game.ACT.go()")
        for r in range(5):
            await pg.wait_for_function('__game.state==="intro"', timeout=60000)
            await pg.evaluate(RUN); await pg.evaluate("__game.ACT.next()")
        out['gp_final'] = await pg.evaluate("document.querySelector('.final h2') && document.querySelector('.final h2').textContent")
        out['trophies'] = await pg.evaluate("__game.trophies")
        out['stickers'] = await pg.evaluate("__game.stickers")
        await pg.evaluate("__game.ACT.menu()"); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/tmp/rp_title.png')
        await pg.evaluate("__game.ACT.mode({ m: 'gp' })"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/rp_cups.png')
        await pg.evaluate("__game.ACT.cup({ i: '0' })"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/rp_racer.png')
        await pg.evaluate("__game.ACT.stickers()"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/rp_stickers.png')
        print(json.dumps(out, indent=1)); print('ERRORS', errs[:10])
        await b.close()
asyncio.run(main())
