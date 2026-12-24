# The 3D parts

Everything in `app/models/` is modelled in Blender by these scripts, sent through [mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) (`execute_blender_code`). They were run on Blender 4.0.

Run them in one Blender scene, in order: `1_kart.py`, `2_engine.py`, `2b_power.py`, `2c_parts.py`, `3_world.py`, `4_export.py`. Each needs the helpers in `0_tools.py` loaded first. `4_export.py` also needs two variables: `OUT` (the `app/models/` folder) and `SRC` (this folder), both ending in `/`.

`2c_parts.py` holds the small parts shown in the garage, such as pistons and gears. The rest go on the kart.

Parts are modelled at simple sizes, for example a cylinder with a bore of 1 and a height of 1. The game stretches and joins them to match each design (`app/kartmesh.js`), so any build gets proper art. Material names (`paint`, `metal`, `rubber`) decide how each surface looks in the game.

You can also edit `scrap_circuit_kit.blend` by hand and export again. Keep the object and material names.
