#!/usr/bin/env python3
"""Thin runner; implementation in emulator_core/journey/scenarios (<=200 lines each)."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from emulator_scenarios import main

if __name__=="__main__":
    main()
