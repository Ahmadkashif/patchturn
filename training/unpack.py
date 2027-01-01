"""Puts the photos named in a label file in a folder, without showing them. unpack.py ZIP LABELS.json FOLDER"""
import json, os, sys, zipfile
z = zipfile.ZipFile(sys.argv[1]); want = json.load(open(sys.argv[2])); os.makedirs(sys.argv[3], exist_ok=True); n = 0
for x in z.namelist():
    b = os.path.basename(x)
    if b in want and '/labels' not in x and not os.path.exists(f'{sys.argv[3]}/{b}'): open(f'{sys.argv[3]}/{b}', 'wb').write(z.read(x)); n += 1
print(n, 'of', len(want))
