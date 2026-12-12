# Hogwarts Skyrail for PICO

[简体中文](README.md) · **English**

Ride online · <https://picopako.github.io/hogwarts/>

[Start at the Black Lake](https://picopako.github.io/hogwarts/#t=123) · [Jump to the castle](https://picopako.github.io/hogwarts/#t=294)

Take a 20-minute roller coaster ride through the station, the Forbidden Forest, the Black Lake and the castle. Pick any of 42 scenes as your starting point.

## Ride in a headset

Open the link in PICO Browser. The page downloads, decompresses and builds the scenery automatically. When you see **Ready to ride**, sit down, face forward and select **Start ride** or **Choose scene**. The browser may ask you to confirm immersive mode. Each eye gets its own view, so you can turn your head and lean to look around. Choose **Window** for a flat preview.

Look down slightly to reveal the console. Raise either hand to summon the wand, point its star at a button and pinch your thumb and index finger when the button glows. With a controller, point and press the trigger.

Aim away from the console and pinch to cycle through six spells. The console, scene names and spell descriptions follow your device language and support Chinese, English, French, Japanese, German and Spanish.

- Aim at the timeline to preview a time and pinch to jump there, jump to the previous or next scene, or skip 10 seconds in either direction.
- Use the center button to pause or resume. Select **Speed** to pick a rate from 0.5× to 4× or use the minus and plus buttons to step through the options.
- The bottom row also lets you restart, mute the sound or exit immersive mode. The page keeps your place when you exit.

## Ride on a computer

Desktop browsers start in window mode. Drag to look around. Press Space to pause or resume, the left and right arrows to seek, and the up and down arrows to adjust speed. Press C to choose a scene or F to toggle full screen.

## Run locally

The project is a static website. The runtime, scenes and soundtrack are bundled. Run the following command from the project root, then open the [local preview](http://localhost:8877/).

```bash
python3 -m http.server 8877 --bind localhost
```

WebXR requires HTTPS or localhost. With a PICO headset connected over USB debugging, run `adb reverse tcp:8877 tcp:8877` and open the same local address in the headset browser.

### Updating assets

The repository includes the built files. After editing `boarding.js`, `cockpit.js`, `wand.js`, `language.js` or `engine/`, run `node pack.mjs` to rebuild `ride.js` and `scenery.bin`. The first build downloads esbuild.

On PICO the compressed scenery is about 11.4 MB and the Opus soundtrack is about 10.1 MB. Browsers without Opus support use the original M4A track. Scene thumbnails load when you open the scene picker.

## Credits

Thanks to [@GeekCatX on X](https://x.com/GeekCatX) for creating and sharing [the original Hogwarts Skyrail](https://hogwarts-skyrail.geekcatxx.chatgpt.site/). The route, real-time 3D scenes, original web interface and soundtrack come from the published project. This adaptation adds immersive stereo WebXR rendering, head tracking and in-ride controls, with rendering adjustments for PICO.
