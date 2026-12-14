#!/usr/bin/env python3
"""Checks the control page in a real browser against a stand-in for the board.

Not part of npm test (it needs Chrome and Playwright for Python). The
stand-in serves page/index.html and answers the API by running the
firmware's own settings code (the dump tool's `api` scene), so the page is
exercised against the real field rules.

    python3 firmware-frame/tests/page_check.py [screenshot.png]
"""
import http.server, os, subprocess, sys, tempfile, threading

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(ROOT, 'firmware-frame', 'squareframe', 'src')
DUMP = os.path.join(tempfile.mkdtemp(prefix='frame-page-'), 'dump')
subprocess.run(['g++', '-std=c++17', '-O1', '-o', DUMP, os.path.join(HERE, 'dump.cpp')] +
               sorted(os.path.join(SRC, f) for f in os.listdir(SRC) if f.endswith('.cpp') and f != 'device.cpp'), check=True)
DEFAULTS = subprocess.run([DUMP, 'api', '', '', ''], capture_output=True, text=True, check=True).stdout.split('\n')[0]
state = {'form': DEFAULTS, 'saved': DEFAULTS, 'posts_without_header': 0}


def api(posted):
    form, js, _ = subprocess.run([DUMP, 'api', state['form'], posted, state['saved']], capture_output=True, text=True, check=True).stdout.split('\n')[:3]
    state['form'] = form
    return js.encode()


class Board(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def reply(self, code, kind, body):
        self.send_response(code); self.send_header('Content-Type', kind); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)

    def do_GET(self):
        if self.path == '/': self.reply(200, 'text/html; charset=utf-8', open(os.path.join(ROOT, 'firmware-frame', 'page', 'index.html'), 'rb').read())
        elif self.path == '/api/state': self.reply(200, 'application/json', api(''))
        else: self.reply(404, 'text/plain', b'')

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0)).decode()
        if self.headers.get('X-Frame') != '1':
            state['posts_without_header'] += 1
            return self.reply(403, 'text/plain', b'')
        if self.path == '/api/set': self.reply(200, 'application/json', api(body))
        elif self.path == '/api/save':
            state['saved'] = state['form']
            self.reply(200, 'application/json', api(''))
        else: self.reply(404, 'text/plain', b'')


def main():
    from playwright.sync_api import sync_playwright, expect
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Board)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = 'http://127.0.0.1:%d/' % srv.server_address[1]
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='chrome')
        page = browser.new_page(viewport={'width': 390, 'height': 800})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url)
        expect(page.locator('#status')).to_have_text('Showing Nebula, Nebula palette. 31 fps.')
        expect(page.locator('#views').get_by_role('button', name='Nebula')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#mins')).to_have_value('10')
        expect(page.locator('#capval')).to_have_text('1.6 A')
        expect(page.locator('#saved')).to_have_text('')

        page.locator('#views').get_by_role('button', name='Flow').click()
        expect(page.locator('#views').get_by_role('button', name='Flow')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#status')).to_contain_text('Showing Flow')
        expect(page.locator('#saved')).to_have_text('Not saved yet')

        page.locator('#pals').get_by_role('button', name='Ocean').click()
        expect(page.locator('#pals').get_by_role('button', name='Ocean')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#status')).to_contain_text('Ocean palette')
        page.locator('#speed').select_option(label='Half speed')
        page.locator('#rotate').uncheck()
        page.locator('#overlay').check()
        page.locator('#mins').fill('25'); page.locator('#mins').blur()
        page.locator('#bright').fill('40'); page.locator('#bright').dispatch_event('change')
        expect(page.locator('#brightval')).to_have_text('40%')
        page.locator('#cap').fill('0.8'); page.locator('#cap').dispatch_event('change')
        expect(page.locator('#capval')).to_have_text('0.8 A')
        page.wait_for_function("() => true"); page.wait_for_timeout(300)
        assert state['form'] == 'view=2&rotate=0&view_min=25&palette=3&overlay=1&cap=0.8&brightness=40&speed=50', state['form']

        page.locator('#mins').fill('500'); page.locator('#mins').blur()      # out of range: the board refuses, the page shows the board's value
        page.locator('body').click(position={'x': 5, 'y': 5})
        page.wait_for_timeout(2500)
        expect(page.locator('#mins')).to_have_value('25')

        page.get_by_role('button', name='Save').click()
        expect(page.locator('#saved')).to_have_text('Saved')
        assert state['saved'] == state['form']

        page.reload()                                                         # a fresh load shows what the board holds
        expect(page.locator('#views').get_by_role('button', name='Flow')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#pals').get_by_role('button', name='Ocean')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#pals button')).to_have_count(17)
        expect(page.locator('#rotate')).not_to_be_checked()
        expect(page.locator('#overlay')).to_be_checked()
        expect(page.locator('#capval')).to_have_text('0.8 A')
        expect(page.locator('#brightval')).to_have_text('40%')
        expect(page.locator('#speed')).to_have_value('50')
        expect(page.locator('#saved')).to_have_text('')

        code = page.evaluate("() => fetch('/api/set', {method: 'POST', body: 'view=0'}).then(r => r.status)")   # no X-Frame header
        assert code == 403 and state['form'].startswith('view=2'), (code, state['form'])
        assert not errors, errors
        if len(sys.argv) > 1: page.screenshot(path=sys.argv[1])
        browser.close()
    print('page check passed')


main()
