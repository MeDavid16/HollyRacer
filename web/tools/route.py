# map CDN URLs to local node_modules copies for offline testing
import re, os
WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
async def setup(pg):
    async def handler(route):
        u = route.request.url
        m = re.search(r'three(?:@0\.128\.0|\.js/r128)/(.*)$', u)
        if 'cdnjs' in u: path='node_modules/three/build/three.min.js'
        else: path='node_modules/three/' + m.group(1)
        await route.fulfill(path=os.path.join(WEB, path), content_type='application/javascript')
    await pg.route(re.compile(r'.*(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net).*'), handler)
    await pg.route(re.compile(r'.*fonts\.(googleapis|gstatic)\.com.*'), lambda r: r.abort())
