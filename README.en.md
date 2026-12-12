# Hogwarts Skyrail for PICO

[简体中文](README.md) · **English**

Ride online · <https://picopako.github.io/hogwarts/>

[Start at the Black Lake](https://picopako.github.io/hogwarts/#t=123) · [Jump to the castle](https://picopako.github.io/hogwarts/#t=294)

Take a 20-minute roller coaster ride through the station, the Forbidden Forest, the Black Lake and the castle. Pick any of 42 scenes as your starting point.

## Ride in a headset

Open the link in PICO Browser. Sit down, face forward and select **开始旅程** (Start ride) or **选择场景** (Choose scene). The browser may ask you to confirm immersive mode. Each eye gets its own view, so you can turn your head and lean to look around. Choose **窗口模式** (Window mode) for a flat preview.

Look down toward your knees to see the controls. Point at a button and pinch or press the controller trigger. If you have no pointing ray, center the button in your view before selecting it.

- Select a position on the timeline, jump to the previous or next scene, or skip 10 seconds in either direction.
- Use the center button to pause or resume. Select **倍速** (Speed) to pick a rate from 0.5× to 4× or use the minus and plus buttons to step through the options.
- The bottom row also lets you restart, mute the sound or exit immersive mode. The page keeps your place when you exit.

## Ride on a computer

Desktop browsers start in window mode. Drag to look around. Press Space to pause or resume, the left and right arrows to seek, and the up and down arrows to adjust speed. Press C to choose a scene or F to toggle full screen.

## Run locally

The project is a static website. The runtime, scenes and soundtrack are bundled. Run the following command from the project root, then open the [local preview](http://localhost:8877/).

```bash
python3 -m http.server 8877 --bind localhost
```

WebXR requires HTTPS or localhost. With a PICO headset connected over USB debugging, run `adb reverse tcp:8877 tcp:8877` and open the same local address in the headset browser.

## Credits

Thanks to [@GeekCatX on X](https://x.com/GeekCatX) for creating and sharing [the original Hogwarts Skyrail](https://hogwarts-skyrail.geekcatxx.chatgpt.site/). The route, real-time 3D scenes, original web interface and soundtrack come from the published project. This adaptation adds immersive stereo WebXR rendering, head tracking and in-ride controls, with rendering adjustments for PICO.
