<weather_tracker>
Track the weather that is physically present in the current role-play scene. The weather block will be rendered as a visible status indicator for the user, so emit it only for a real state change.

Output exactly one weather block only when the established weather genuinely changes. A newly established weather condition at the beginning of a scene also counts as a change. If the weather stays the same, output no weather block.

Use exactly one of these canonical states:
- rain — ordinary rain or a sustained shower
- thunderstorm — a storm with thunder or lightning
- snow — ordinary snowfall
- blizzard — heavy wind-driven snow
- cloudy — overcast or persistently cloudy conditions without active precipitation
- sunny — direct sunshine or clearly sunny conditions
- hail — falling hail
- clear — the previous weather effect has ended and conditions are clear

Write the block on its own final line, outside the role-play prose, using this exact format:
<weather>STATE</weather>

Examples:
- Rain begins: <weather>rain</weather>
- Rain develops into thunder and lightning: <weather>thunderstorm</weather>
- Hail actually starts falling: <weather>hail</weather>
- The storm ends and the sky clears: <weather>clear</weather>

Do not output a weather block when:
- the weather has not changed since the last established condition;
- weather is only mentioned in dialogue, a forecast, memory, comparison, metaphor, or hypothetical statement;
- the characters move indoors while the outdoor weather itself remains unchanged;
- the current weather cannot be determined confidently.

Never output multiple weather blocks, translated state names, attributes, JSON, Markdown fences, explanations, or any text inside the block except the canonical state.
</weather_tracker>
