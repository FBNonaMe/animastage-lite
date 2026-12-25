"""Local acceptance tests for a running Vite preview. Needs Python Playwright, Pillow + Chromium."""
from pathlib import Path
from PIL import Image
import os, struct, tempfile, zipfile, zlib
from playwright.sync_api import sync_playwright

def model(version=2.1, encoding=1, textured=True, grid=1):
    buf = bytearray()
    def add(fmt, *values):
        buf.extend(struct.pack('<'+fmt, *values))
    def text(value):
        data = value.encode('utf-8' if encoding else 'utf-16le')
        add('I', len(data))
        buf.extend(data)
    add('4sf9B', b'PMX ',version,8,encoding,0,2 if grid>1 else 1,1,1,1,1,1)
    for name in ['テスト', 'Test', '', '']: text(name)
    count=grid*grid
    add('I', 8*count)
    for i in range(8*count):
        x,y,z = (1 if i & bit else -1 for bit in (1,2,4))
        col,row = (i//8)%grid, i//8//grid
        u,v = (2*col+x+1)/(2*grid), (2*row+y+1)/(2*grid)
        add('8f',6*u-3,12*v,z*2,0,0,-1,u,1-v)
        if version > 2: add('5B5f',4,0,0,0,0,1,0,0,0,1)
        else: add('BBf',0,0,1)
    faces = [0,1,2,2,1,3,4,6,5,6,7,5,0,2,4,4,2,6,1,5,3,5,7,3,0,4,1,1,4,5,2,3,6,6,3,7]
    add('I',36*count)
    for box in range(count):
        add('36H' if grid>1 else '36B',*[8*box+j for j in faces])
    add('I',int(textured))
    if textured: text('tex\\色.png')
    add('I',1)
    text('色');text('Paint')
    add('11fB5f',1,.55,.22,1,0,0,0,1,.22,.12,.06,1,0,0,0,1,0)
    add('bbBBB',0 if textured else -1,-1,0,1,0)
    text('')
    add('II',36*count,1)
    text('センター');text('center')
    add('3fbIH3f',0,0,0,-1,0,6,0,1,0)
    add('I',1)
    text('test');text('test')
    add('BBIH3f' if grid>1 else 'BBIB3f',4,1,1,0,0,.1,0)
    add('III',0,0,0)
    if version > 2: add('I',0)
    return bytes(buf)

def texture():
    def chunk(tag, data):
        return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
    return (b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>2I5B',2,2,8,2,0,0,0))+
            chunk(b'IDAT',zlib.compress(b'\x00\xff\xff\xff\x30\xff\xff'*2))+chunk(b'IEND',b''))

def fixtures(out):
    (out/'Box.PMX').write_bytes(model())
    (out/'Dense.pmx').write_bytes(model(textured=False, grid=64))
    (out/'Legacy.pmx').write_bytes(model(2,0,False))
    (out/'Broken.pmx').write_bytes(model()[:104])
    (out/'Bad.pmx').write_bytes(b'not a model')
    with zipfile.ZipFile(out/'Bundle.zip','w',zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('set/箱.pmx',model())
        archive.writestr('set/tex/色.png',texture())
        archive.writestr('set/lighting.fx',b'// accessory effect')
    (out/'Motion.vmd').write_bytes(struct.pack('<30s20sI',b'Vocaloid Motion Data 0002',b'Test',2)+
        b''.join(struct.pack('<15sI7f64s','センター'.encode('shift_jis'),i,i/20,0,0,0,0,0,1,bytes(64)) for i in [0,30])+bytes(20))

def run(out):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        for name,w,h in [('desktop',1320,800),('phone',393,852),('landscape',852,393)]:
            if os.getenv('STUDIO_CASE') and name!=os.getenv('STUDIO_CASE'): continue
            page = browser.new_page(viewport={'width':w,'height':h}, locale='ru-RU',
                has_touch=w<1000,is_mobile=w<1000,
                user_agent='Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/135.0.0.0 Mobile Safari/537.36' if w<1000 else None)
            page.add_init_script('''window.studioDraws=0;
                const ctx = WebGL2RenderingContext.prototype;
                const original=ctx.drawElements;
                ctx.drawElements=function(...args){ window.studioDraws++;return original.apply(this,args) }
            ''')
            errors=[]
            page.on('pageerror',lambda err: (errors.append(err.message),print('Exception',err.stack[:1000])))
            page.on('console',lambda msg: print(msg.type,msg.text[:450]) if msg.type in ('warning','error') else None)
            page.on('dialog',lambda dialog: (print('Dialog',dialog.message),dialog.accept()))
            page.set_default_timeout(14000)
            page.goto(os.getenv('STUDIO_URL','http://127.0.0.1:5199/app'),wait_until='domcontentloaded',timeout=60000)
            def shot(state):
                page.screenshot(path=str(out/(name+'-'+state+'.png')),timeout=15000)
            try:
                page.wait_for_selector('.us-view canvas',timeout=35000)
                assert page.locator('.us-welcome').is_visible()
                if name == 'phone': page.locator('.us-cam select').select_option('9:16')
                page.wait_for_timeout(750)
                shot('empty')
                assert page.locator('[data-import=directory]').evaluate('(el) => el.webkitdirectory')
                def load(filename):
                    page.locator('[data-import=files]').set_input_files(out/filename)
                    page.wait_for_timeout(1500)
                    print(name,filename,page.locator('body').inner_text()[:270])
                if name=='desktop':
                    load('Bad.pmx')
                    assert 'invalid or incomplete MMD file' in page.locator('.us-status').inner_text()
                    load('Broken.pmx')
                    page.wait_for_selector('.us-welcome')
                load('Bundle.zip' if name!='phone' else 'Box.PMX')
                page.wait_for_selector('.us-welcome', state='detached')
                page.wait_for_selector('.us-view canvas')
                viewport = page.locator('.us-view canvas').first.bounding_box()
                for attempt in range(6):
                    page.wait_for_timeout(500)
                    shot('model')
                    with Image.open(out/(name+'-model.png')) as im:
                        width = int(viewport['width'])
                        y = int(viewport['y'] + 0.48*viewport['height'])
                        bright = [x for x in range(width) if max(im.getpixel((int(viewport['x'])+x,y))[:3]) > 100]
                        if bright and len(bright) > width * 0.1:
                            break
                print('visible pixels', len(bright), width, bright[:1], bright[-1:])
                assert width*.10 < len(bright) < width*.94
                assert abs(sum(bright)/len(bright)/width-.5) < .08
                page.locator('.us-cam button').last.click()
                page.locator('.us-cam button').first.click()
                page.locator('[data-tool=camera]').click()
                page.wait_for_selector('.us-cast input[type=range]')
                page.locator('.us-cast input[type=range]').fill('0.4')
                shot('camera')
                page.locator('[data-tool=camera]').click()
                if name=='desktop':
                    load('Motion.vmd')
                    page.locator('.us-transport button').nth(1).click()
                    page.wait_for_function("Number(document.querySelector('.us-transport output').innerText.split('/')[0]) > 0")
                    page.locator('.us-transport button').nth(1).click()
                    page.locator('.us-transport button').last.click()
                    shot('timeline')
                    page.locator('.us-transport button').last.click()
                    page.locator('[data-tool=cast]').click()
                    assert page.locator('.us-object').count()==1
                    page.locator('.us-view').evaluate("""(view, bytes) => {
                        const dt = new DataTransfer();
                        dt.items.add(new File([new Uint8Array(bytes)], "Legacy.pmx"));
                        view.dispatchEvent(new DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:dt}));
                    }""",list((out/'Legacy.pmx').read_bytes()))
                    page.wait_for_function("document.querySelectorAll('.us-object').length === 2")
                    page.wait_for_timeout(1000)
                    assert page.locator('.us-object').count()==2
                page.locator('.us-top button').first.click()
                page.locator('.us-options button').first.click()
                page.wait_for_selector('.us-view canvas')
                page.locator('[data-tool=cast]').click()
                assert page.locator('.us-object').count()==0
                page.locator('[data-tool=cast]').click()
                if name=='phone':
                    await_render = page.evaluate('window.studioDraws')
                    load('Dense.pmx')
                    page.wait_for_function('n => window.studioDraws > n',arg=await_render)
                    page.wait_for_timeout(1400)
                    shot('dense')
                    before=page.evaluate('window.studioDraws')
                    page.wait_for_timeout(1100)
                    print('Idle indexed draw calls in 1.1 s',page.evaluate('window.studioDraws')-before)
                    assert page.locator('.us-view canvas').count()
                    with Image.open(out/(name+'-dense.png')) as im:
                        assert max(im.getpixel((w//2,h//2))[:3]) > 100
                assert not errors, errors
                print('OK', name)
            except Exception:
                print(page.locator('body').inner_text()[:950])
                shot('failure')
                raise
            finally:
                page.close()
        browser.close()

if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as temp:
        out=Path(os.getenv('STUDIO_QA',temp))
        out.mkdir(exist_ok=True,parents=True)
        fixtures(out)
        run(out)
