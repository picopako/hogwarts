# Hogwarts Skyrail for PICO

[简体中文](README.md) · **English**

Ride online · <https://picopako.github.io/hogwarts/>

[Start at the Black Lake](https://picopako.github.io/hogwarts/#t=123) · [Jump to the castle](https://picopako.github.io/hogwarts/#t=294)

Take a 20-minute roller coaster ride through the station, the Forbidden Forest, the Black Lake and the castle. Pick any of 42 scenes as your starting point.

## Ride in a headset

Open the link in PICO Browser. The page downloads, decompresses and builds the scenery automatically. It also precompiles shaders for immersive mode to reduce stalls as new scenes come into view. When you see **Ready to ride**, sit down, face forward and select **Start ride** or **Choose scene**. The browser may ask you to confirm immersive mode. Each eye gets its own view, so you can turn your head and lean to look around. Choose **Window** for a flat preview.

Look down slightly to see the console. Raise either hand to summon the wand. When you look down, the wand tilts like a pen so you can keep your wrist relaxed. You can also aim with a controller. A button lights up when you point at it. Hold steady for 0.8 seconds to fill the ring around the reticle and activate the button. Restart and exit take 1.3 seconds. Move away to cancel or to use the same button again.

Away from the console, **flick the wand downward**. The spell fires when the tip stops descending or rebounds, even if your hand is still moving forward or sideways. Lifting, sweeping sideways or slowly lowering your hand will not cast a spell. Six effects cycle in order with variations on each cast, from strands of light and a shield to birds, fire, ice and a silver whale.

The console, scene names and spell descriptions follow your device language and support Chinese, English, French, Japanese, German and Spanish.

- Aim at the timeline to preview a time and hold steady to jump there. The buttons below switch scenes or skip 10 seconds in either direction.
- Use the center button to pause or resume. Select **Speed** to pick a rate from 0.5× to 4× or use the minus and plus buttons to step through the options.
- The bottom row also lets you restart, mute the sound or exit immersive mode. The page keeps your place when you exit.

## Ride on a computer

Desktop browsers start in window mode. Drag to look around. Press Space to pause or resume, the left and right arrows to seek, and the up and down arrows to adjust speed. Press C to choose or search for a scene, [ and ] for the previous or next scene, P to save the current view as a PNG and F to toggle full screen.

Scenes you have visited are marked with ✓, and the home page offers to continue from where you left off. These records stay in your browser.

Quality is chosen for your device. Change it to Smooth, Balanced or High in the ride guide, or add `?quality=smooth`, `balanced` or `high` to the address. If frames stay late, the ride lowers its load step by step.

## Run locally

The project is a static website. The runtime, scenes and soundtrack are bundled. Run the following command from the project root, then open the [local preview](http://localhost:8877/).

```bash
python3 -m http.server 8877 --bind localhost
```

WebXR requires HTTPS or localhost. With a PICO headset connected over USB debugging, run `adb reverse tcp:8877 tcp:8877` and open the same local address in the headset browser.

### Updating assets

The repository includes the built files. After editing `boarding.js`, `cockpit.js`, `wand.js`, `spells.js`, `language.js`, `quality.js` or `engine/`, run `node pack.mjs` to rebuild `ride.js` and `scenery.bin`. The first build downloads esbuild.

On PICO the compressed scenery is about 11.4 MB and the Opus soundtrack is about 10.1 MB. Browsers without Opus support use the original M4A track. Scene thumbnails load when you open the scene picker.

## Credits

Thanks to [@GeekCatX on X](https://x.com/GeekCatX) for creating and sharing [the original Hogwarts Skyrail](https://hogwarts-skyrail.geekcatxx.chatgpt.site/). The route, real-time 3D scenes, original web interface and soundtrack come from the published project. This adaptation adds immersive stereo WebXR rendering, head tracking and in-ride controls, with rendering adjustments for PICO.
