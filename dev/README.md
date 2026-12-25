# Craft handoff · 22 December 2026

**Start here.** Read `AGENTS.md`, run `git status --short --branch`, then pick one open task below. The last gameplay release is **`b4a6fee`**. The handoff adds documentation and a browser test only. No native packages were rebuilt in this pass.

- Recent commits include `4928210` for liquid removal and center-first crater rebuilding, `79ed351` for contextual dialogue, `ada5971` for the wrist HUD and Pack, `16cdb88` for Survival pickup slots and `bff343c` for village simulation.
- [Play](https://craft.revision.site/app/) · [Player guide](https://craft.revision.site/) · [Developer reference](../README.md) · [Packaging](../native/README.md)
- The active branch is **`master` on the `revision` remote**. The local tracking branch `origin/master` was 153 commits behind at the pause. Compare with `git ls-remote --heads revision master` before interpreting a large ahead count. Avoid resetting or force-pushing to reconcile it.
- This checkout already had an unstaged edit to `AGENTS.md` and a deletion of `libs/gen-chunk-mesh.js`. The two go together. Leave them to their owner. The live mesher is `libs/mesh.ents` → `libs/mesh.wasm`. The old note in `AGENTS.md` about no saved player data predates IndexedDB and SQL.
- New worlds use the open layout: no village at spawn, village squares in 192-block cells, and one kind of person per kind of place (`libs/places.js`, `libs/town.js`). `terrain(seed, open)` picks the layout from a `craft.layout.*` marker in localStorage, set for fresh random seeds and by Rebuild. Unmarked worlds, including every explicit `?seed=`, keep the village at spawn so saved builds and the player guide's `craft` scenes still fit.
- The owner wants inexpensive devices to remain playable, including Quest 1 via WebXR, older iPads and Android TVs. Keep frame work bounded. Dialogue runs offline with authored replies. Keep the voxel sandbox playable independently of the quests.

## Next work, in order

1. **[ ] Confirm large guest impacts on physical devices.** Start with the test below, then repeat with a TV or iPad as guest and swap which device hosts. Test a 2,048-block drop near a column seam, a second overlapping impact, and a landing far from the host. Record time to first visual change, loss of support and outer terrain update separately. Check for hanging in the air, repeated sound or damage, and frame stalls. Place a block in the crater, rejoin, then reopen the host save. The placed block must survive, with no duplicate salvage or restored liquid sources.
2. **[ ] Check slow and interrupted rooms.** Delay the host response beyond 1.5 seconds or disconnect just before landing. Verify the temporary mesh disappears, collision stays authoritative, and resync applies the edit once. Try a concurrent placement by another player. The automated worker test explicitly cancels a preview. It does not simulate losing a network reply. If delays track floods, measure the size and frequency of `state(false)` in `libs/coop.js` before changing the protocol. A liquid version change currently sends all active non-natural cells and drained IDs.
3. **[ ] Test on a real headset.** Check wrist HUD comfort and readability with both controllers, one controller and tracking loss. Lower the left hand to clear the view. Press Y then right grip for Pack, cycle categories, equip with the right trigger, and craft a nested ingredient. Test talking, history and exiting VR. Stereo simulation passed earlier. Physical Quest comfort is unverified. A native Quest build is deferred.
4. **[ ] Run a family playtest.** Start a new world and follow the arrow to the first village. Ask the smith about the bell, pick the windmill, then find the farmer at the mill and make a Town delivery in any village. Blow up a mill and check that Story names another farmer. Check whether a new player understands the next step without prompting. Resume a paired guest character from a second device in the same hosted world. Confirm position, gear, mode and hotbar, and verify the old session stops saving. Also try switching spectator targets during a dive.
5. **[ ] Review code size and duplication.** At `b4a6fee`, `node code-budget.mjs` reported 121,091 tokens and 4,683 decisions across 75 files against limits of 8,724 and 133. This check is red independently of the passing suite. Use `--show` to review scope, especially the separate screen and XR entry points. Share rules where useful, keep input-specific interfaces, and avoid silently raising the limits.
6. **[ ] Plan the next release after hardware feedback.** Check the online game and bundled offline world separately. Use `native/README.md` when a device refresh is requested. Longer-term ideas include richer consequences for village choices and a persistent host for family rooms. Neither requires a runtime LLM.

## Verify on ryze

Run heavy work on **ryze**, including browser tests, full suites and builds. Use a directory of your own under `~/work`. Leave the owner's checkouts alone. From the Mac repo root, these commands make a fresh **committed** snapshot. For uncommitted work sync the edited files to the same scratch copy first.

```sh
work=$(ssh ryze.local 'mkdir -p ~/work && mktemp -d ~/work/craft-check-XXXXXX')
git archive HEAD | ssh ryze.local "cd '$work' && tar xf -"
ssh ryze.local "cd '$work' && sh -s" <<'CHECK'
set -e
for testfile in tests/*.mjs; do
  node "$testfile"
done
CHECK
ssh ryze.local "cd '$work' && node code-budget.mjs --show"
```

All 48 Node test files passed at the pause. No install is needed for them. Each file runs in its own process because some replace browser globals. Quick targeted checks include `tests/impact-stream.mjs`, `tests/impact.mjs`, `tests/build-save.mjs`, `tests/liquids.mjs`, `tests/town.mjs`, `tests/dialogue.mjs` and `tests/xr-workshop.mjs`.

### Reproduce the guest dive

Start or reuse Revision live preview before editing. Use the preview URL printed for **your** checkout. The browser test runs the served files, so check the latest preview save. It opens a temporary room with two isolated signed-out Chrome profiles, blocks service workers and ignores hardware gamepads. It requires internet access. Install Playwright Core only in the scratch directory on ryze. Chrome is already installed there.

```sh
preview=https://craft---jwhs69ca.revision.site
ssh ryze.local "cd '$work' && ~/.bun/bin/bun add --dev playwright-core@1.66.1 && node dev/high-drop.mjs '$preview'"
```

The script injects measurement hooks into the test pages only. It equips Comet Boots and moves the guest to X 12, Y 2057, Z 23 on seed `dive`. Gravity and the multiplayer loop handle the descent to Y 9. The expected crater radius is 39. If a source hook changes, update the anchor in [high-drop.mjs](high-drop.mjs).

| Guest measurement after touchdown | Example on ryze |
| --- | ---: |
| Local burst callback | 3 ms |
| First preview mesh uploaded | 151 ms |
| Host edit received | 187 ms |
| First frame with the center support gone | 317 ms |
| Four sampled positions 31 blocks out cleared | 498 ms |

These timings come from one headless SwiftShader run. Physical devices will differ. The last metric samples collision at four points. Full rendering can finish later. The original single-column loop took about 2.48 seconds for the outer samples. A fast host response can skip the preview entirely. Compare several runs under similar load.

## Find the relevant code

| Area | Start here |
| --- | --- |
| Start and control flow | `app/launch.js` routes to `fly/app.js` or `xr/app.js`. Both use `libs/scene.js`. Screen controls live under `fly/`. Headset controls use `xr/tools.js`, `xr/workshop.js`, `xr/wrist.js` and `libs/hud.js`. |
| Landings and rendering | `libs/player.js` computes contact speed. `libs/blast.js` scales the radius without a cap. `libs/coop.js` sends impacts. `libs/chunk.js` budgets uploads. `libs/terrain-worker.js` and `libs/world.js` prioritize nearby meshes. `libs/crater.js` handles removal, rim softening and support masks. |
| Host and persistence | The host orders edits, owns creatures, fire, fluids, TNT and shared quests. `libs/build-save.js` records ordered blasts and later edits. `libs/liquids.js` suppresses destroyed natural sources even across unloaded columns. Surviving sources can flow back in. |
| Character saves | `libs/checkpoint.js` and `libs/character-save.js` checkpoint linked guests about every 1.5 seconds and on exit. Verso entries in `_server/characters.ver` use account, slot, world and session generation. The host's world remains local. A room code is temporary. |
| Story and NPCs | `libs/quest.js` and `libs/quest-book.js` cover The Shattered Sky. `libs/town.js`, `libs/bell.js`, `libs/favors.js` and `libs/council.js` drive The Hollow Bell's 32 paths, simulation and conversations. `fly/dialogue.js` and `libs/hud.js` display the same choices. |

For an authorized release, stage explicit paths, check the staged diff, push with `git push revision master`, then verify with `node agent.mjs --server https://revision.studio --wait craft`. Keep the root layout and committed WASM. `revision-config.json` excludes this directory and native packaging files from the public game.
