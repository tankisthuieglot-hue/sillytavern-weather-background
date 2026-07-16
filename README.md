# Weather Background for SillyTavern

Weather Background turns a hidden AI weather tracker into a full-screen CSS effect behind SillyTavern. It supports Russian and English and never reacts to weather words outside the tracker tag.

## Local installation

In SillyTavern, open **Extensions → Install Extension** and paste:

`https://github.com/tankisthuieglot-hue/sillytavern-weather-background`

Alternatively, copy this project folder to `SillyTavern/data/default-user/extensions/sillytavern-weather-background`. Restart SillyTavern, enable **Weather Background**, and open its settings to adjust the effect, opacity, restoration, and chat-change behavior.

## Prompt for SillyTavern

Use one of the ready-made packs:

- `packs/hidden` hides the tracker from the chat;
- `packs/visible-html` renders it as a compact HTML weather indicator.

Each pack contains an English system prompt, a display Regex, and a prompt-only cleaner that removes weather tags from context at depth 5 and older. Do not enable both display Regex scripts at once.

Example: `<weather>hail</weather>`. The prompt asks the model to emit a tracker only when the established weather genuinely changes.

Supported states: rain/дождь, thunderstorm/гроза, snow/снег, blizzard/метель, cloudy/облачно or пасмурно, sunny/солнечно, hail/град, clear/ясно. Unknown tracker values leave the current effect unchanged.

## Chat and mobile behavior

Tracker weather is cleared before every chat transition and can be restored from the newest valid tag in the newly opened chat. The permanent-effect reset policy is enabled by default. On screens up to 600 px wide, new scenes use fewer particles and clouds while keeping all depth layers; desktop counts remain unchanged.

## Effects

Rain, thunderstorm, snow, blizzard, clouds, sun, and hail use CSS animation with a bounded pool of browser-generated elements. Reduced-motion browser settings stop animation and lightning.

## Community

Looking for SillyTavern presets and a place to chat? [Join our Discord community](https://discord.gg/zrEzPKxMqU).
