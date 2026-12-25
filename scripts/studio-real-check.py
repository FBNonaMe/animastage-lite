"""Run a local PMX/VMD check. Set MMD_TEST_DIR to a directory containing model.zip and dance.vmd."""
from pathlib import Path
import json, os, sys, time
from playwright.sync_api import sync_playwright
root=Path(os.environ['MMD_TEST_DIR'])
name=os.getenv('MMD_RUN','test')
mode=os.getenv('MMD_CASE','phone')
mobile=mode=='phone'
init="""(()=>{
window.met={draw:0,uploads:0,loss:0,intervals:[],blocks:[],peak:0,tag:'idle',last:0};
let m=window.met,p=WebGL2RenderingContext.prototype;
m.poses=new Set();m.deforms=0;
const update=p.bufferSubData;
p.bufferSubData=function(target,offset,array,...args){
 if(target===this.ARRAY_BUFFER && array instanceof Float32Array && array.length>1000)m.deforms++;
 return update.call(this,target,offset,array,...args)
};
for (const fn of ['drawElements','texImage2D','texSubImage2D']){
const raw=p[fn];p[fn]=function(...args){ if(fn==='drawElements'){m.draw++;m.last=performance.now()}else {
 m.uploads++;
 const a = args.find(arg=>arg instanceof Float32Array && arg.length>=4096);
 if(a && fn==='texSubImage2D'){
   let sum=0;
   for(let i=0;i<a.length;i+=23)sum+=a[i];
   if(Number.isFinite(sum))m.poses.add(Math.round(sum*1000));
 }
}return raw.apply(this,args)}}
document.addEventListener('webglcontextlost',()=>m.loss++,true);
try{new PerformanceObserver(l=>l.getEntries().forEach(e=>m.blocks.push(Math.round(e.duration)))).observe({type:'longtask'})}catch{}
let last=0;
function tick(t){if(last>0)m.intervals.push(Math.round(t-last));last=t;requestAnimationFrame(tick)}
requestAnimationFrame(tick)
})()"""
def stage(tag):
    data=page.evaluate("""()=>{
    const m=window.met, arr=m.intervals.slice(2).sort((a,b)=>a-b)
    const ret={draw:m.draw,tex:m.uploads,loss:m.loss,frames:arr.length,rafMedian:arr[Math.floor(arr.length*.5)],raf95:arr[Math.floor(arr.length*.95)],worst:arr.at(-1),blocks:m.blocks.sort((a,b)=>b-a).slice(0,6),heap:Math.round(performance.memory.usedJSHeapSize/1048576),playhead:document.querySelector('.us-transport output')?.textContent,status:document.querySelector('.us-status')?.textContent,poses:m.poses.size, deforms:m.deforms};
    m.draw=m.uploads=0;m.intervals=[];m.blocks=[];m.poses.clear();m.deforms=0;return ret
    }""")
    print(tag,data,flush=True)
    assert not data['loss'], 'WebGL context lost'
    if tag in ('play','replay'):
        assert data['draw'] and int(data['playhead'].split('/')[0])>0, 'Playback stalled'
        if os.getenv('MMD_CHECK_SKIN'):
            assert data['poses']>2, 'No animated bone matrix changes'
    if tag=='seek': assert data['playhead'].split('/')[0].strip()=='152'
    return data
def log(msg):
    s=msg.text
    if "Secondary motion active" in s: motion.append(s)
    if msg.type in ('error','warning') or '[MMD]' in s or '[Studio]' in s:
        if 'GPU stall' not in s and 'Bone detected' not in s: print(msg.type,s[:340],flush=True)
def load(filename):
    start=time.monotonic()
    page.locator('[data-import=files]').set_input_files(root/filename)
    print('input',filename,round(time.monotonic()-start,2),flush=True)
def shot(label):
    page.screenshot(path=str(root/(name+'-'+label+'.png')),timeout=20000)
with sync_playwright() as pw:
    gpu_args = ['--enable-gpu','--use-angle=d3d11'] if os.getenv('MMD_D3D11') else ['--enable-unsafe-swiftshader','--use-angle=swiftshader']
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=gpu_args+['--enable-precise-memory-info','--js-flags=--expose-gc'])
    page=browser.new_page(viewport={'width':393,'height':852} if mobile else {'width':1100,'height':720},locale='ru-RU',is_mobile=mobile,has_touch=mobile,user_agent='Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/135.0.0.0 Mobile Safari/537.36' if mobile else None)
    errors=[]
    motion=[]
    page.on('pageerror',lambda e: (errors.append(e.message), print('exception',e.stack[:600])))
    page.on('crash',lambda *a: (errors.append('Crash'),print('CRASH')))
    page.on('console',log)
    page.on('dialog',lambda d:d.accept())
    page.set_default_timeout(30000)
    page.add_init_script(init)
    try:
        page.goto(os.getenv('STUDIO_URL','http://127.0.0.1:5199/app'),wait_until='domcontentloaded')
        page.wait_for_selector('.us-view canvas')
        if mobile: page.locator('.us-cam select').select_option('9:16')
        page.wait_for_timeout(800);stage('empty')
        print('GPU', page.locator('.us-view canvas').first.evaluate("""c=>{
            const gl=c.getContext('webgl2');if(!gl)return 'unavailable';
            return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
        }"""))
        profile=os.getenv('MMD_PROFILE')
        if profile:
            cdp=page.context.new_cdp_session(page)
            cdp.send('Profiler.enable');cdp.send('Profiler.setSamplingInterval',{'interval':1700});cdp.send('Profiler.start')
        def record(tag):
            if not profile:return
            data=cdp.send('Profiler.stop')['profile']
            (root/(name+'-'+tag+'.json')).write_text(json.dumps(data),'utf-8')
            cdp.send('Profiler.start')
        start=time.monotonic()
        load('model.zip')
        page.wait_for_function("!document.querySelector('.us-welcome') && met.draw>5")
        print('first painted mesh', round(time.monotonic()-start,2))
        page.wait_for_timeout(1800);stage('loaded');record('pmx');shot('rest')
        start=time.monotonic()
        load('dance.vmd')
        page.wait_for_function("Number(document.querySelector('.us-transport output').textContent.split('/')[1])>120")
        print('VMD ready',round(time.monotonic()-start,2))
        page.wait_for_timeout(500);stage('clip');record('vmd')
        play=page.locator('.us-transport button').nth(1)
        play.click()
        playback_start = time.monotonic()
        page.wait_for_timeout(int(os.getenv('MMD_PLAY_MS', '5000')))
        playback=stage('play')
        elapsed = time.monotonic()-playback_start
        print('play measurement', round(elapsed,2), 's, changed poses/sec', round(playback['poses']/elapsed,1))
        record('play');shot('dance')
        play.click();page.wait_for_timeout(600);stage('paused')
        page.locator('.us-transport input[type=range]').fill('152')
        page.wait_for_function('met.draw>0');page.wait_for_timeout(600);stage('seek');shot('seek')
        if os.getenv('MMD_SWAPS'):
            load('second.vmd')
            if os.getenv('MMD_SECOND_END'):
                page.wait_for_function("n=>Number(document.querySelector('.us-transport output').textContent.split('/')[1])===n",arg=int(os.environ['MMD_SECOND_END']))
            page.wait_for_timeout(1500);stage('second')
            if os.getenv('MMD_INVALID_VMD'):
                valid = page.locator('.us-transport output').inner_text()
                bad = b'Vocaloid Motion Data 0002'.ljust(50, b'\0')+b'\xff'*4
                page.locator('[data-import=files]').set_input_files(
                    {'name':'truncated.vmd','mimeType':'application/octet-stream','buffer':bad})
                page.wait_for_timeout(750)
                assert page.locator('.us-transport output').inner_text()==valid, 'Damaged motion replaced valid clip'
                print('damaged VMD retained active clip', valid)
            play.click();page.wait_for_timeout(int(os.getenv('MMD_REPLAY_MS', '2800')));stage('replay');play.click()
        page.locator('.us-top button').first.click();page.locator('.us-options button').first.click()
        page.wait_for_function("document.querySelector('.us-transport output').textContent.trim()==='0 / 120'")
        page.locator('[data-tool=cast]').click()
        assert page.locator('.us-object').count()==0, 'Character remained after clearing' 
        page.wait_for_timeout(1000);page.evaluate('window.gc?.()');stage('clear')
        assert not errors, errors
        if os.getenv('MMD_CHECK_PHYSICS'): assert motion, 'Expected moving PMX bodies'

        print('OK',mode)
    except Exception as e:
        print('error',str(e)[:400])
        if not page.is_closed() and not errors:
            print(page.locator('body').inner_text()[-520:]);shot('failed')
        raise
    finally:
        browser.close()
