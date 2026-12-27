#!/usr/bin/env python3
"""Drives the installed release APK on a running emulator with adb and saves real screenshots.

Usage: emulator-run.py OUT_DIR
Env: DEMO_PASSWORD, SEED_EMAIL_DOMAIN. The server address is typed into the app's own login field.
"""
import os, re, subprocess, sys, time, xml.etree.ElementTree as ET

PKG = 'com.Flow.Flow'
SERVER = 'http://10.0.2.2:4000'
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
PASSWORD = os.environ['DEMO_PASSWORD']
DOMAIN = os.environ['SEED_EMAIL_DOMAIN']


def adb(*a, check=True):
    return subprocess.run(['adb', *a], capture_output=True, text=True, check=check).stdout


def nodes():
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
    xml = adb('exec-out', 'cat', '/sdcard/ui.xml', check=False)
    try:
        root = ET.fromstring(xml[xml.index('<'):])
    except Exception:
        return []
    out = []
    for n in root.iter('node'):
        m = re.match(r'\[(\d+),(\d+)\]\[(\d+),(\d+)\]', n.get('bounds', ''))
        if m:
            x1, y1, x2, y2 = map(int, m.groups())
            label = ' '.join(filter(None, [n.get('text'), n.get('content-desc')]))
            out.append((label, (x1 + x2) // 2, (y1 + y2) // 2, n.get('class', '')))
    return out


def find(*needles, want_class=None):
    for label, x, y, cls in nodes():
        if any(n.lower() in label.lower() for n in needles) and (want_class is None or want_class in cls):
            return x, y, label
    return None


def wait_for(*needles, timeout=40):
    end = time.time() + timeout
    while time.time() < end:
        hit = find(*needles)
        if hit:
            return hit
        wait_btn = find("isn't responding")
        if wait_btn:
            w = find('Wait')
            if w:
                adb('shell', 'input', 'tap', str(w[0]), str(w[1]))
        time.sleep(1.5)
    raise SystemExit(f'timed out waiting for any of {needles}; screen has: {[n[0] for n in nodes()][:25]}')


def tap(*needles, timeout=40):
    # On a small screen the target can sit below the fold: look, then scroll up a little and look again.
    for _ in range(4):
        hit = find(*needles)
        if hit:
            break
        sw, sh = screen()
        adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.75)), str(sw // 2), str(int(sh * 0.35)), '300')
        time.sleep(1)
    x, y, _ = wait_for(*needles, timeout=timeout)
    adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(1.2)


def screen():
    m = re.findall(r'(\d+)x(\d+)', adb('shell', 'wm', 'size'))
    return tuple(map(int, m[-1]))


def shot(name):
    time.sleep(1.5)
    data = subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, check=True).stdout
    with open(os.path.join(OUT, name + '.png'), 'wb') as f:
        f.write(data)
    print('saved', name, len(data))


def type_into(index, text):
    # Flutter exposes the field labels only inside the semantics tree, so pick the field by its order on screen.
    fields = sorted([n for n in nodes() if 'EditText' in n[3]], key=lambda n: n[2])
    if len(fields) <= index:
        raise SystemExit(f'expected field {index}, found {len(fields)}: {[n for n in nodes()][:30]}')
    adb('shell', 'input', 'tap', str(fields[index][1]), str(fields[index][2]))
    time.sleep(0.8)
    adb('shell', 'input', 'text', text.replace(' ', '%s'))
    adb('shell', 'input', 'keyevent', '111')  # close the keyboard
    time.sleep(0.8)


def register_shots(tag):
    # Opens the registration form, scrolls through it, then goes back to sign-in.
    tap('Create an account', 'أنشئ حسابًا')
    shot(f'{tag}-1b-register')
    sw, sh = screen()
    adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.8)), str(sw // 2), str(int(sh * 0.2)), '300')
    shot(f'{tag}-1c-register-scrolled')
    tap('Sign in', 'سجّل الدخول')


import json, urllib.request


def api(method, path, token=None, body=None):
    req = urllib.request.Request('http://localhost:4000/api/v1' + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={'content-type': 'application/json', **({'authorization': 'Bearer ' + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        return e.code, None


_rec = None


def rec_start(name):
    """Real screen recording from the emulator (adb screenrecord, 3 minute cap per file)."""
    global _rec
    adb('shell', 'rm', '-f', f'/sdcard/{name}.mp4', check=False)
    _rec = (name, subprocess.Popen(['adb', 'shell', 'screenrecord', '--bit-rate', '3000000', '--time-limit', '175', f'/sdcard/{name}.mp4']))


def rec_stop():
    global _rec
    if not _rec:
        return
    name, proc = _rec
    adb('shell', 'pkill', '-2', 'screenrecord', check=False)
    try:
        proc.wait(timeout=15)
    except Exception:
        proc.kill()
    time.sleep(2)
    adb('pull', f'/sdcard/{name}.mp4', os.path.join(OUT, f'{name}.mp4'), check=False)
    _rec = None
    out = os.path.join(OUT, f'{name}.mp4')
    if not os.path.exists(out) or os.path.getsize(out) < 20000:
        raise SystemExit(f'CAPTURE FAILED: {name}.mp4 missing or empty')
    print('recorded', name, os.path.getsize(out))


