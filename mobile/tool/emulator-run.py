#!/usr/bin/env python3
"""Drives the installed release APK on a running emulator with adb and saves real screenshots.

Usage: emulator-run.py OUT_DIR
Env: DEMO_PASSWORD, SEED_EMAIL_DOMAIN. The server address is typed into the app's own login field.
"""
import os, re, subprocess, sys, time, xml.etree.ElementTree as ET

PKG = 'com.flow.flow_mobile'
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


def journey(tag, lang):
    """A brand-new person registers in the app; an admin then grants access and tracking.view through the API; the app reflects each step."""
    ar = lang == 'ar'
    email = f'journey-{lang}@{DOMAIN}'
    rec_start(f'video-{lang}-1-register')
    TYPED.clear()
    adb('shell', 'am', 'force-stop', PKG, check=False)
    adb('shell', 'pm', 'clear', PKG)
    adb('shell', 'input', 'keyevent', '3')
    time.sleep(2)
    adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1')
    wait_for('Sign in', 'تسجيل الدخول', 'دخول')
    if ar and find('Sign in'):
        tap('العربية')
    if not ar and find('تسجيل الدخول'):
        tap('English')
    tap('Create an account', 'أنشئ حسابًا')
    fill(SERVER)
    fill('Sara Newuser')
    # the factory sheet rows are not always labelled for uiautomator: use the label when present, else tap the first row by position
    for _try in range(3):
        if find('Pick your factory', 'اختر مصنعك'):
            tap('Pick your factory', 'اختر مصنعك')
            time.sleep(2.5)
        if _try == 0:
            shot(f'{tag}-1a-register-factory-sheet')
        hit = find('F1')
        sw, sh = screen()
        if hit and not find('Scrim'):
            adb('shell', 'input', 'tap', str(hit[0]), str(hit[1]))
        else:
            for yf in (0.856, 0.84, 0.872):
                adb('shell', 'input', 'tap', str(sw // 3), str(int(sh * yf)))
                time.sleep(1.5)
                if not find('Scrim'):
                    break
        time.sleep(1.5)
        hide_keyboard()
        if not find('Scrim') and not find('Pick your factory', 'اختر مصنعك'):
            break
    time.sleep(1)
    hide_keyboard()
    tap('Pick your department', 'اختر قسمك')
    sw, sh = screen()
    time.sleep(2)
    shot(f'{tag}-1-register-department-sheet')
    # take the first department row offered in the sheet
    # the sheet rows expose no label to uiautomator: tap where the first row sits and check the form is reachable again
    hide_keyboard()
    for yf in (0.917, 0.905, 0.93, 0.89, 0.917):
        adb('shell', 'input', 'tap', str(sw // 3), str(int(sh * yf)))
        time.sleep(1.5)
        if len([n for n in nodes() if 'EditText' in n[3]]) >= 3:
            break
    # closing the sheet gives focus back to the name field and reopens the keyboard: close it again
    hide_keyboard()
    shot(f'{tag}-1b-register-after-department')
    time.sleep(1)
    fill('Accountant')
    fill(email)
    fill('Correct-Horse-9')
    fill('Correct-Horse-9')
    shot(f'{tag}-2-register-filled')
    labels = [n[0] for n in nodes() if 'EditText' in n[3]]
    print('register form fields', labels)
    filled = [l for l in labels if l]
    if find('Pick your department', 'اختر قسمك'):
        raise SystemExit('REGISTRATION CHECK FAILED: department not chosen')
    if len(labels) < 6 or len(filled) < 6:
        raise SystemExit(f'REGISTRATION CHECK FAILED: expected 6 filled fields, got {labels}')
    print('REGISTRATION CHECK OK')
    matches = [n for n in nodes() if n[0] in ('Create account', 'إنشاء الحساب')]
    adb('shell', 'input', 'tap', str(matches[-1][1]), str(matches[-1][2]))
    wait_for('Documents', 'المستندات')
    shot(f'{tag}-3-new-user-no-access-empty-list')
    time.sleep(2)
    rec_stop()
    rec_start(f'video-{lang}-2-grant-and-tracking')
    # admin grants access to factory 1 and the voucher type; the new user then files one voucher (API), still without custody data
    _, cfo = api('POST', '/auth/login', body={'email': f'cfo@{DOMAIN}', 'password': PASSWORD})
    ctok = cfo['accessToken']
    _, sites = api('GET', '/sites', ctok)
    f1 = [x for x in sites['items'] if x['code'] == 'F1'][0]['id']
    _, me = api('POST', '/auth/login', body={'email': email, 'password': 'Correct-Horse-9'})
    utok = me['accessToken']
    _, prof = api('GET', '/me', utok)
    print('grant access', api('PUT', f'/access/users/{prof["id"]}', ctok, {'typeCodes': ['CDV'], 'siteIds': [f1]})[0])
    st, d = api('POST', '/documents', utok, {'typeCode': 'CDV', 'siteId': f1, 'summary': 'Journey voucher', 'amount': '250.00', 'currency': 'EGP', 'payload': {'payee': 'Acme', 'paymentMethod': 'cash', 'purpose': 'Journey'}})
    print('create doc', st)
    api('POST', f'/documents/{d["id"]}/submit', utok, {'version': d['version']})
    sw, sh = screen()
    adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.3)), str(sw // 2), str(int(sh * 0.7)), '300')
    wait_for('CDV-F1')
    shot(f'{tag}-4-after-access-grant-list')
    tap('CDV-F1')
    wait_for('Journey voucher', 'Sara Newuser')
    shot(f'{tag}-5-detail-no-tracking-cards')
    print('grant tracking.view', api('PUT', f'/access/users/{prof["id"]}/capabilities', ctok, {'overrides': [{'key': 'tracking.view', 'effect': 'allow'}]})[0])
    adb('shell', 'input', 'keyevent', '4')
    time.sleep(1.5)
    tap('CDV-F1')
    wait_for('Where it is now', 'مكانه الآن')
    shot(f'{tag}-6-detail-with-tracking-cards-after-grant')
    time.sleep(2)
    rec_stop()
    # a fresh voucher from the demo employee waits for the department manager, who approves it in the app
    _, emp = api('POST', '/auth/login', body={'email': f'employee@{DOMAIN}', 'password': PASSWORD})
    _, nd = api('POST', '/documents', emp['accessToken'], {'typeCode': 'CDV', 'siteId': f1, 'summary': f'Approval demo {lang}', 'amount': '900.00', 'currency': 'EGP', 'payload': {'payee': 'Acme', 'paymentMethod': 'cash', 'purpose': 'Demo'}})
    api('POST', f'/documents/{nd["id"]}/submit', emp['accessToken'], {'version': nd['version']})
    rec_start(f'video-{lang}-3-approve')
    scenario(f'{tag}-approver', 'deptmanager', lang, approve=True, pick=f'Approval demo {lang}')
    rec_stop()



TYPED = []


def keyboard_visible():
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml', check=False)
    xml = adb('exec-out', 'cat', '/sdcard/ui.xml', check=False)
    return 'inputmethod' in xml


def hide_keyboard():
    # BACK closes the soft keyboard first (it only leaves the screen when no keyboard is showing), so look before pressing it
    for _ in range(3):
        if not keyboard_visible():
            return
        adb('shell', 'input', 'keyevent', '4')
        time.sleep(1.2)


def fill(text):
    """Types into the first field that is still really empty (no text at all); scrolls to find one."""
    for attempt in range(6):
        eds = sorted([n for n in nodes() if 'EditText' in n[3]], key=lambda n: n[2])
        if text == SERVER and any(n[0] == text for n in eds):
            TYPED.append(text)
            return
        if text == SERVER and eds and eds[0][0] != '':
            target = eds[0]
        else:
            empty = [n for n in eds if n[0] == '']
            target = empty[0] if empty else None
        if target:
            adb('shell', 'input', 'tap', str(target[1]), str(target[2]))
            time.sleep(0.8)
            adb('shell', 'input', 'text', text.replace(' ', '%s'))
            time.sleep(0.5)
            hide_keyboard()
            TYPED.append(text)
            return
        sw, sh = screen()
        hide_keyboard()
        if attempt % 2 == 0:
            adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.7)), str(sw // 2), str(int(sh * 0.35)), '300')
        else:
            adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.3)), str(sw // 2), str(int(sh * 0.8)), '300')
        time.sleep(1)
    raise SystemExit('no empty field found; fields seen: ' + repr([n[0] for n in eds]) + ' typed: ' + repr(TYPED))


def scenario(tag, user, lang, approve=False, pick='CDV-F1'):
    TYPED.clear()
    adb('shell', 'am', 'force-stop', PKG, check=False)
    adb('shell', 'pm', 'clear', PKG)
    adb('shell', 'input', 'keyevent', '3')
    time.sleep(2)
    adb('shell', 'monkey', '-p', PKG, '-c', 'android.intent.category.LAUNCHER', '1')
    wait_for('Sign in', 'تسجيل الدخول', 'دخول')
    if lang == 'ar' and find('Sign in'):
        tap('العربية')
    if lang == 'en' and find('تسجيل الدخول'):
        tap('English')
    ar = lang == 'ar'
    shot(f'{tag}-1-login')
    if tag.endswith('cfo-ar') or tag.endswith('cfo-en'):
        register_shots(tag)
    fill(SERVER)
    fill(f'{user}@{DOMAIN}')
    fill(PASSWORD)
    shot(f'{tag}-2-login-filled')
    # the sign-in button label equals the screen title text, so tap the last match (the button)
    matches = [n for n in nodes() if n[0] in ('Sign in', 'دخول')]
    adb('shell', 'input', 'tap', str(matches[-1][1]), str(matches[-1][2]))
    wait_for(pick)
    shot(f'{tag}-3-list')
    tap(pick)
    wait_for('Hana Employee')
    shot(f'{tag}-4-detail')
    sw, sh = screen()
    adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.8)), str(sw // 2), str(int(sh * 0.25)), '300')
    shot(f'{tag}-5-detail-scrolled')
    if approve:
        tap('اعتماد', 'Approve')
        shot(f'{tag}-6-approve-dialog')
        tap('تأكيد', 'Confirm')
        time.sleep(2)
        shot(f'{tag}-7-after-approve')


size = sys.argv[2] if len(sys.argv) > 2 else None
if size:
    w, h, d = size.split('x')
    adb('shell', 'wm', 'size', f'{w}x{h}')
    adb('shell', 'wm', 'density', d)
def launcher_icon(name):
    adb('shell', 'input', 'keyevent', '3')
    time.sleep(2)
    w, h = screen()
    adb('shell', 'input', 'swipe', str(w // 2), str(int(h * 0.85)), str(w // 2), str(int(h * 0.2)), '300')
    time.sleep(2)
    shot(name)
    adb('shell', 'input', 'keyevent', '3')


label = 'large' if not size else 'small'
if os.environ.get('JOURNEY'):
    journey(f'journey-{label}-en', 'en')
    journey(f'journey-{label}-ar', 'ar')
    sys.exit(0)
launcher_icon(f'{label}-launcher-icon')
scenario(f'{label}-cfo-ar', 'cfo', 'ar')
scenario(f'{label}-cfo-en', 'cfo', 'en')
scenario(f'{label}-employee-ar', 'employee', 'ar')
scenario(f'{label}-employee-en', 'employee', 'en')
scenario(f'{label}-deptmanager-en', 'deptmanager', 'en', approve=True)
if size:
    adb('shell', 'wm', 'size', 'reset')
    adb('shell', 'wm', 'density', 'reset')
