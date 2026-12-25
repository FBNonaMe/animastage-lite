"""Production smoke checks for a fresh workspace and obsolete preferences."""
import json, os, re, runpy, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

def check(browser, out, device, width, height):
    errors = []
    legacy = 'ui1' if device == 'desktop' else 'ui3'
    p = browser.new_page(viewport={'width':width,'height':height}, locale='ru-RU',
                         is_mobile=width < 1000, has_touch=width < 1000)
    p.add_init_script("localStorage.setItem('as_lang','ru');localStorage.setItem('as_editor_interface_v4','%s')" % legacy)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m: print(m.text[:250]) if m.type=='error' else None)
    p.on('dialog',lambda d:d.accept())
    p.set_default_timeout(13000)
    p.goto(os.getenv('STUDIO_URL','http://127.0.0.1:5199/app'),wait_until='domcontentloaded',timeout=60000)
    find=p.locator
    def click(selector): find(selector).first.click()
    def button(name): p.get_by_role('button',name=name,exact=True).first.click()
    def label(name): return p.get_by_label(name,exact=True)
    def number(name,n):
        label(name).fill(str(n))
        label(name).press('Enter')
    def frame(): return int(find('.us-transport output').inner_text().split('/')[0])
    def shot(name): p.screenshot(path=str(out/(device+'-'+name+'.png')))
    try:
        p.wait_for_selector('.us-view canvas',timeout=40000)
        assert find('section.us').get_attribute('lang')=='en'
        assert not re.search('[А-Яа-я]|UI [013][.]0', find('body').inner_text())
        click('.us-top button')
        assert 'Empty scene' in find('.us-options').inner_text()
        assert 'interface' not in find('.us-options').inner_text().lower()
        click('.us-top button')
        if width >= 1000: p.keyboard.press('Control+k')
        else: click('[data-tool=more]')
        search=label('Search tools')
        search.fill('cloth')
        click('[title="Pin Physics Studio"]')
        search.fill('')
        assert 'Physics Studio' in find('.us-finder .us-entry').first.inner_text()
        search.fill('marker')
        search.press('Enter')
        number('Go to frame',12)
        button('Set in')
        button('Add')
        label('Marker 12').fill('Opening')
        number('Go to frame',42)
        button('Set out')
        p.keyboard.press('m')
        label('Marker 42').fill('Turn')
        click('[title="Previous marker"]')
        label('Preview speed').select_option('2')
        button('Loop')
        click('.us-review .us-action')
        p.wait_for_function("document.querySelector('.us-transport output').innerText.startsWith('42 /') && !!document.querySelector('.us-transport [title=Play]')")
        click('[title="Previous frame"]')
        assert frame()==41
        button('Save camera view')
        label('View name 1').fill('Wide')
        click('[title="Recall Wide"]')
        p.wait_for_timeout(450)
        find('.us-scroll').evaluate('el=>el.scrollTop=0')
        shot('review')
        click('.us-heading button')
        find('[data-import=files]').set_input_files(out/'Box.PMX')
        p.wait_for_selector('.us-welcome',state='detached')
        p.wait_for_timeout(1400)
        click('[data-tool=cast]')
        if not find('.us-selected').count(): click('.us-object button')
        label('Model name').fill('Test rig')
        click('.us-selected summary')
        number('rotation Y',27)
        number('Model scale',1.2)
        with p.expect_download() as download:
            click('.us-top [title=Save]')
        project=out/(device+'.animastage')
        download.value.save_as(project)
        saved=json.loads(project.read_text('utf-8'))
        assert saved['models'][0]['rotation'][1]==27 and saved['models'][0]['scale']==1.2
        assert saved['models'][0]['name']=='Test rig'
        review=saved['settings']['review']
        assert review['views'][0]['name']=='Wide' and review['markers'][0]['name']=='Opening'
        assert review['inFrame']==12 and review['outFrame']==42 and review['rate']==2 and not review['loop']
        button('Reset transform')
        find('input[accept*="animastage"]').set_input_files(project)
        p.wait_for_function("""document.querySelector('[aria-label="rotation Y"]')?.value === '27'""")
        number('rotation Y',15)
        with p.expect_download():
            click('.us-top [title=Save]')
        click('.us-top button')
        click('.us-versions summary')
        click('.us-versions button')
        click('[data-tool=cast]')
        click('.us-selected summary')
        assert label('rotation Y').input_value() == '27'
        invalid=out/'invalid.animastage'
        invalid.write_text('{"format":"animastage","version":2,"name":"bad"}')
        find('input[accept*="animastage"]').set_input_files(invalid)
        p.get_by_text('Invalid project file', exact=True).wait_for()
        assert label('rotation Y').input_value() == '27'
        click('[data-tool=fx]')
        p.wait_for_timeout(600)
        assert len(find('.us-scroll').inner_text()) > 30
        assert not re.search('[А-Яа-я]|UI [013][.]0',find('.us-scroll').inner_text())
        click('[data-tool=fx]')
        click('.us-transport [title="Playback tools"]')
        assert label('Marker 42').input_value()=='Turn'
        button('Play once')
        click('.us-review .us-action')
        p.wait_for_timeout(950)
        assert find('.us-transport [title=Pause]').count()
        click('.us-review .us-action')
        assert 12<=frame()<=42
        click('.us-top button')
        button('Empty scene')
        click('.us-transport [title="Playback tools"]')
        assert find('.us-entry').count()==0
        assert not errors,errors
        print('PASS',device,'English, pins, markers, ranges, saved view, PMX transform, save, restore, previous save, invalid project, FX, clear')
    except Exception:
        print('Failed',device,errors,find('body').inner_text()[:650])
        shot('review-fail')
        raise
    finally:
        p.close()

if __name__=='__main__':
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        out=Path(os.getenv('STUDIO_QA',temp))
        out.mkdir(exist_ok=True,parents=True)
        runpy.run_path(str(Path(__file__).with_name('studio-check.py')))['fixtures'](out)
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        for device in [('desktop',1376,810),('phone',393,852),('landscape',852,393)]:
            if not os.getenv('STUDIO_CASE') or os.getenv('STUDIO_CASE')==device[0]:
                check(browser,out,*device)
        browser.close()
