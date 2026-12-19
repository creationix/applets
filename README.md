Hand written minecraft style 3d engine that works in browsers and xr.

Chunk meshing is compiled from Encantis (`libs/mesh.ents`) to `libs/mesh.wasm`.

The Revision project slug is `craft`. After deploy, main is served at https://craft.revision.site/

View in a browser with touch or keyboard+mouse or gamepad controls at `/fly/`.

View in a WebXR capable browser (such as Oculus Browser) for an immersive view at `/xr/`.

## Streaming worlds

Open `/fly/?seed=meadow` or `/xr/?seed=meadow` to visit the same terrain.
The default seed is `craft`. Fly with WASD and use E to climb or Q to descend.

The world extends horizontally and is 32 blocks tall. A worker generates two
16³ chunks per column, meshes them with a one-block neighbor border, and
transfers the vertices to the renderer. Columns load nearest first within
five columns of the camera. GPU buffers are released beyond six columns
and voxel data beyond seven. A nearby block moves into adjacent air every
200 ms when a suitable pair exists within 20 blocks of the camera.
These edits disappear when their voxel data is evicted.
