# Scale person anatomy

The head and hand meshes are derived from MakeHuman's `hm08` base mesh and its young adult male morph. They are bundled locally; the preview makes no external asset requests.

Sources:

- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj
- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/caucasian-male-young.target
- Asset license: https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md

These graphical assets were released under CC0 1.0 Universal. See `LICENSE.txt`. Original asset credits: Data Collection AB, Joel Palmius, Jonas Hauquier, and the MakeHuman community.

Only the head/neck and one hand are retained. The morph is applied, the meshes are triangulated, and dimensions are converted to metres. Rebuild the JSON files with:

```sh
python3 scripts/build-person-anatomy.py /path/to/base.obj /path/to/caucasian-male-young.target
```

The application adds clothing, hair, glasses, vertex colors, hand placement, and the final 1.75 m scale.
