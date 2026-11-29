#!/usr/bin/env python3
"""Sotto-varianti della home B2 (design principale): b2 = eroe con foto, b2m = eroe con mascotte CyberDoc."""
import os
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
src = open(os.path.join(R, 'bozza/index.html'), encoding='utf-8').read()
for k, extra in [('b2', ''), ('b2m', ' b2m')]:
    h = src.replace('<body class="tema-b2 home">', f'<body class="tema-b2 home{extra}">').replace('</title>', '</title><meta name="robots" content="noindex">', 1)
    d = os.path.join(R, 'bozza/varianti', k); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8').write(h)
print('ok')
