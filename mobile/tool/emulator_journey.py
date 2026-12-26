from emulator_core import *
from emulator_core import _adb,_dump,_tap_text,_tap_id,_wait_text,_log,_shot,_set_text,_key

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
    # factory: open the sheet and tap the F1 row (labelled in the UI dump)
    for _try in range(3):
        tap_above_keyboard('Pick your factory', 'اختر مصنعك')
        time.sleep(1.5)
        if find('F1'):
            break
    shot(f'{tag}-1a-register-factory-sheet')
    x, y, _ = wait_for('F1', timeout=15)
    adb('shell', 'input', 'tap', str(x), str(y))
    time.sleep(2)
    # department: bring its field above the keyboard, open the sheet, tap its first row by position (row has no label)
    tap_above_keyboard('Pick your department', 'اختر قسمك')
    time.sleep(2)
    sw, sh = screen()
    shot(f'{tag}-1-register-department-sheet')
    adb('shell', 'input', 'tap', str(sw // 3), str(int(sh * 0.917)))
    time.sleep(2)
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
    if len(filled) != len(labels) or any(l != l.strip() for l in labels):
        raise SystemExit(f'REGISTRATION CHECK FAILED: a visible field is empty or polluted: {labels}')
    print('REGISTRATION CHECK OK')
    matches = [n for n in nodes() if n[0] in ('Create account', 'إنشاء الحساب')]
    adb('shell', 'input', 'tap', str(matches[-1][1]), str(matches[-1][2]))
    wait_for('Good morning', 'Good afternoon', 'Good evening', 'صباح الخير', 'مساء الخير')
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



