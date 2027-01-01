"""A 256-bit picture hash for every photo of a set, read straight from the zip. Used to find copies between sets and scenes within one."""
import io, sys, zipfile, numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
def one(b):
    a = np.asarray(Image.open(io.BytesIO(b)).convert('L').resize((17, 16), Image.BOX), dtype=np.int16); return np.packbits(a[:, 1:] > a[:, :-1])
if __name__ == '__main__':
    z = zipfile.ZipFile(sys.argv[1]); n = sorted(x for x in z.namelist() if x.lower().endswith(('.jpg', '.png', '.jpeg')))
    with ProcessPoolExecutor(6) as ex: h = list(ex.map(one, (z.read(x) for x in n), chunksize=32))
    np.savez(sys.argv[2], names=np.array(n), h=np.stack(h)); print(len(n))
