from emulator_core import *
from emulator_core import _adb,_dump,_tap_text,_tap_id,_wait_text,_log,_shot,_set_text,_key
from emulator_journey import *

TYPED = []


def hide_keyboard():
    # ESC only. BACK mangled the typed text and left the sheet scrim stuck; work around the keyboard by scrolling instead
    adb('shell', 'input', 'keyevent', '111')
    time.sleep(0.5)


def scroll_up_small():
    """Scrolls the form with a swipe that stays above the soft keyboard."""
    sw, sh = screen()
    adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.5)), str(sw // 2), str(int(sh * 0.15)), '400')
    time.sleep(1)


def tap_above_keyboard(*labels):
    for _ in range(4):
        hit = find(*labels)
        sw, sh = screen()
        if hit and hit[1] < sh * 0.62:
            adb('shell', 'input', 'tap', str(hit[0]), str(hit[1]))
            time.sleep(1.5)
            return
        scroll_up_small()
    try:
        shot('debug-cannot-reach')
    except Exception:
        pass
    raise SystemExit(f'cannot reach {labels}; screen has: {[(n[0], n[2]) for n in nodes()][:25]}')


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
        if attempt % 3 == 2:
            adb('shell', 'input', 'swipe', str(sw // 2), str(int(sh * 0.15)), str(sw // 2), str(int(sh * 0.5)), '400')
        else:
            scroll_up_small()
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
        # The dialog's confirm button carries the same label as the page button under it: take the last one on screen.
        hits = [(x, y) for label, x, y, cls in nodes() if any(n.lower() in label.lower() for n in ('اعتماد', 'Approve'))]
        x, y = hits[-1]
        adb('shell', 'input', 'tap', str(x), str(y))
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
