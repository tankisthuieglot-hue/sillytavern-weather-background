# Weather Background for SillyTavern

Weather Background turns a hidden AI weather tracker into a full-screen CSS effect behind SillyTavern. It supports Russian and English and never reacts to weather words outside the tracker tag.

![Weather Background snow effect in SillyTavern](assets/weather-background-preview.png)

*Snow effect with the Visible HTML tracker indicator.*

## Local installation

In SillyTavern, open **Extensions → Install Extension** and paste:

`https://github.com/tankisthuieglot-hue/sillytavern-weather-background`

Alternatively, copy this project folder to `SillyTavern/data/default-user/extensions/sillytavern-weather-background`. Restart SillyTavern, enable **Weather Background**, and open its settings to adjust the effect, opacity, restoration, and chat-change behavior.

## Tracker packs

Everything needed for the weather tracker is available directly from this page:

| Pack | Tracker prompt | Display Regex | Context cleaner |
| --- | --- | --- | --- |
| Hidden tracker | [Prompt](packs/hidden/weather-prompt.md) | [Hide from chat](packs/hidden/display-cleaner.json) | [Remove after depth 5](packs/hidden/context-cleaner-depth-5.json) |
| Visible HTML | [Prompt](packs/visible-html/weather-prompt.md) | [HTML indicator](packs/visible-html/weather-indicator.json) | [Remove after depth 5](packs/visible-html/context-cleaner-depth-5.json) |

The Hidden pack removes the tracker from the visible chat. The Visible HTML pack renders it as a compact weather indicator. Import the JSON files into SillyTavern Regex and do not enable both display Regex scripts at once.

Example: `<weather>hail</weather>`. The prompt asks the model to emit a tracker only when the established weather genuinely changes.

Supported states: rain/дождь, thunderstorm/гроза, snow/снег, blizzard/метель, cloudy/облачно or пасмурно, sunny/солнечно, hail/град, clear/ясно. Unknown tracker values leave the current effect unchanged.

## Chat and mobile behavior

Tracker weather is cleared before every chat transition and can be restored from the newest valid tag in the newly opened chat. The permanent-effect reset policy is enabled by default. Narrow screens automatically use fewer particles. If a mobile browser does not show the normal background layer, enable **Mobile compatibility mode** in the extension settings: it places an optimized layer in SillyTavern's main shell and temporarily makes the chat background 72% opaque so the weather remains visible beneath the text. This option is disabled by default and does not alter the saved theme.

## Effects

Rain, thunderstorm, snow, blizzard, clouds, sun, and hail use CSS animation with a bounded pool of browser-generated elements. Reduced-motion browser settings stop animation and lightning.

## Community

Looking for SillyTavern presets and a place to chat? [Join our Discord community](https://discord.gg/zrEzPKxMqU).
