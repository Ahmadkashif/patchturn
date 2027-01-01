# Data, models and fonts

Pages opened 2026-12-31. The photo sets are **not** in this folder. What ships is our own trained model, a general model by others, and a few road photos listed below.

| What | Licence on its page | How we use it |
|---|---|---|
| Road photos from Brazil, ANTT and UFMT, https://zenodo.org/records/24990106, described in arXiv:2612.18544 | CC BY 4.0 | Training, tuning and testing. The authors blurred faces and plates before release. Photos named in `training/sample_photos.txt`, cut to the road and made smaller, are in `assets/sample/`. Photo 008477, made smaller, is `tests/road.jpg`, and `tests/road.mp4` moves across it. Two more are in `public/site/` |
| IRDD, road photos from Iraq, https://zenodo.org/records/21167531 | CC BY 4.0 | Training, tuning and testing. Never shown, because people in it can be recognised |
| Road photos from Italy, https://zenodo.org/records/18528034 | CC BY 4.0 | Testing only. Never shown |
| YOLOX-tiny trained on COCO, Megvii, https://github.com/Megvii-BaseDetection/YOLOX | Apache 2.0, text in `models/LICENSE-yolox-tiny-coco.txt` | The start for our model, and as it is, in another file format, to find the people and vehicles we blur (`models/yolox-tiny-coco.onnx`) |
| Overpass, Delve Withrington, Dave Bailey, Thomas Jockin and others | SIL Open Font License 1.1, text in `assets/fonts/OFL.txt` | Website, app and PDF |

CC BY 4.0: https://creativecommons.org/licenses/by/4.0/. The credit also stands on the home page and on `/method`.

**Our model** `models/patchturn-1.onnx` started from YOLOX-tiny and was trained by us on the photos from Brazil and Iraq.

**Were the sets copied from somewhere?** We looked for Street View marks, for file names from other sets, and for near-equal pictures between the sets. We found none. That is not proof.

**Looked at and not used:** RDD2022, a large set of road damage photos from six countries. Part of it comes from Google Street View, which does not allow this use, and its pages disagree about the licence.
