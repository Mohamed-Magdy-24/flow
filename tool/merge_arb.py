#!/usr/bin/env python3
"""Merge hand-written ARB parts (<=200 lines each) into generated app_<loc>.arb."""
import json,pathlib,sys
root=pathlib.Path(__file__).resolve().parent.parent
for loc in ('en','ar'):
 parts=sorted((root/f'mobile/lib/core/l10n/app_{loc}_parts').glob('part_*.arb'),key=lambda p:int(p.stem.split('_')[1]))
 merged={'@@comment':'GENERATED from app_'+loc+'_parts/part_*.arb by tool/merge_arb.py - do not edit; edit the parts.'}
 for p in parts: merged.update(json.loads(p.read_text()))
 out=root/f'mobile/lib/core/l10n/app_{loc}.arb'
 text=json.dumps(merged,ensure_ascii=False,indent=2)+'\n'
 if '--check' in sys.argv:
  if out.read_text()!=text: print(f'STALE generated {out}'); sys.exit(1)
 else: out.write_text(text); print('wrote',out)
