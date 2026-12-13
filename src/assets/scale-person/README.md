# Scale person anatomy

The head and arm meshes are derived from MakeHuman's `hm08` base mesh and its young adult male morph. They are bundled locally and require no network requests at runtime.

Sources:

- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/3dobjs/base.obj
- https://github.com/makehumancommunity/makehuman/blob/master/makehuman/data/targets/macrodetails/caucasian-male-young.target
- Asset license: https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.ASSETS.md

These graphical assets were released under CC0 1.0 Universal. See `LICENSE.txt`. Original asset credits: Data Collection AB, Joel Palmius, Jonas Hauquier, and the MakeHuman community.

The extraction script applies the morph, triangulates the meshes and converts dimensions to metres. It keeps the head and neck together and cuts one arm above the elbow, under the sleeve. The preview mirrors that arm for the other side. Run the following command to regenerate the two JSON assets.

```sh
python3 scripts/build-person-anatomy.py /path/to/base.obj /path/to/caucasian-male-young.target
```

The application adds clothing, hair, glasses, vertex colors, arm posing, and the final 1.75 m scale.
