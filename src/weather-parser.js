const WEATHER_ALIASES = new Map([
    ['дождь', 'rain'], ['ливень', 'rain'], ['rain', 'rain'], ['shower', 'rain'],
    ['гроза', 'thunderstorm'], ['thunderstorm', 'thunderstorm'], ['storm', 'thunderstorm'],
    ['снег', 'snow'], ['snow', 'snow'],
    ['метель', 'blizzard'], ['blizzard', 'blizzard'],
    ['облачно', 'cloudy'], ['пасмурно', 'cloudy'], ['cloudy', 'cloudy'], ['overcast', 'cloudy'],
    ['солнечно', 'sunny'], ['sunny', 'sunny'],
    ['град', 'hail'], ['hail', 'hail'],
    ['ясно', 'clear'], ['clear', 'clear'],
]);

const TRACKER_PATTERN = /<(погода|weather)>\s*([^<]+?)\s*<\/\1>/giu;

export function normalizeWeatherState(value) {
    return WEATHER_ALIASES.get(value.trim().toLowerCase()) ?? null;
}

export function parseWeatherTrackers(text) {
    const matches = [...text.matchAll(TRACKER_PATTERN)];
    if (matches.length === 0) {
        return { cleanText: text, state: null, found: false };
    }

    const cleanText = text
        .replace(TRACKER_PATTERN, '')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    const state = matches
        .slice()
        .reverse()
        .map(match => normalizeWeatherState(match[2]))
        .find(Boolean) ?? null;

    return {
        cleanText,
        state,
        found: true,
    };
}
