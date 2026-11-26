"""Touch-browser smoke on a local or public URL; only fresh, isolated dev saves."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--revision')
    args = parser.parse_args()
    parsed = urlsplit(args.url)
    assert parsed.scheme in ('http', 'https') and parsed.netloc
    assert not parsed.query and not parsed.fragment and not parsed.username
    base = args.url.rstrip('/') + '/'
    args.out.mkdir(parents=True, exist_ok=True)
    report = {'base': base, 'viewport': [390, 760], 'errors': []}

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge')

        def context(seed=None):
            ctx = browser.new_context(viewport={'width': 390, 'height': 760},
                                      has_touch=True, is_mobile=True)
            if seed:
                ctx.add_init_script('for(const [k,v] of Object.entries(' + json.dumps(seed) +
                                    "))localStorage.setItem('yq2t_'+k,JSON.stringify(v))")
            page = ctx.new_page()
            page.on('pageerror', lambda e: report['errors'].append(str(e)))
            return ctx, page

        ctx, page = context()
        response = page.goto(base + '?dev&days=1&hour=10', wait_until='domcontentloaded')
        assert response.ok, response.status
        report['homepageSHA256'] = hashlib.sha256(response.body()).hexdigest()
        if args.revision:
            release = page.request.get(base + 'release.json')
            assert release.ok, release.status
            report['release'] = release.json()
            assert report['release']['revision'] == args.revision
            assert report['release']['game_entry_sha256'] == report['homepageSHA256']
        page.wait_for_function('window.__booted && !window.__assetErrors.length')
        assert page.locator('#loadProgress').is_hidden()
        assert page.locator('#loadStatus').is_hidden()
        page.locator('#nick').fill('烟测新客')
        page.locator('#enter').click()
        page.locator('#lookChoices button').first.click()
        page.locator('#lookConfirm').click()
        page.wait_for_function('window.__world?.hero')
        page.wait_for_function("document.activeElement.id==='tripSkip'")
        assert page.locator('#btnMute').is_hidden()
        assert page.locator('#tripMute').is_visible()
        page.wait_for_timeout(600)
        page.screenshot(path=str(args.out / 'first-visit.png'))
        page.keyboard.press('Escape')
        page.wait_for_function("document.activeElement.id==='btnMap'")
        page.locator('#btnMap').click()
        page.locator('#map').wait_for()
        assert page.locator('#mapBody').is_hidden()
        selection = page.locator('#mapSelection').bounding_box()
        canvas = page.locator('#mapCv').bounding_box()
        assert selection['y'] + selection['height'] <= canvas['y']
        page.screenshot(path=str(args.out / 'map.png'))
        report['firstVisitAndMap'] = True
        ctx.close()

        seed = {'nick': '烟测亭客', 'look': {'id': 'm_short', 'gender': 'male', 'skin': 'light'},
                'last_pos': {'map': 'dao', 'x': 360, 'y': 575, 'face': 'up'},
                'visited': ['foot', 'dao'], 'coach_done': 1, 'dao_guide': 1}
        ctx, page = context(seed)
        page.goto(base + '?dev&days=8&hour=10', wait_until='domcontentloaded')
        page.wait_for_function('window.__booted && !window.__assetErrors.length')
        page.locator('#enter').click()
        page.wait_for_function('window.__world?.hero')
        page.wait_for_timeout(600)
        page.locator('#btnMap').click()
        page.locator('#mapSelection [data-activity-id="qin"]').click()
        page.locator('.paper-prayer').wait_for(timeout=60000)
        for node in ('mgInfo', 'activityTip', 'mgMusicStatus'):
            assert page.locator('#' + node).is_hidden(), node
        assert page.locator('#mgMusicDetails').evaluate('e=>!e.open')
        page.locator('#mgMusicDetails summary').focus()
        page.keyboard.press('Space')
        assert page.locator('#mgMusicDetails').evaluate('e=>e.open')
        page.keyboard.press('Space')
        assert page.locator('#mgMusicDetails').evaluate('e=>!e.open')
        page.locator('.prayer-form input').fill('小禾')
        page.locator('.prayer-form input').press('Enter')
        page.get_by_role('button', name='点一盏烛', exact=True).click()
        assert page.locator('.prayer-status').inner_text() == '点一下或上滑，送出这张纸。'
        page.screenshot(path=str(args.out / 'candle.png'))
        page.locator('.prayer-paper[data-kind="pine"]').click()
        page.locator('.prayer-sheet-control').click()
        page.wait_for_function("!document.querySelector('.prayer-fire').classList.contains('offered')")
        text = page.locator('.prayer-status').inner_text()
        assert text == '已为小禾送出一张纸钱，纸钱已化作余烬。', text
        assert page.evaluate('Prayer.list()[0].papers') == 1
        page.screenshot(path=str(args.out / 'result.png'))
        report['prayerResult'] = text
        report['prayerSingleCount'] = True
        ctx.close()
        browser.close()
    assert not report['errors'], report['errors']
    report['ok'] = True
    (args.out / 'receipt.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
