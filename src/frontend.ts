import weatherStyles from '../style.css' with { type: 'text' };
import { setWeatherEffect } from './background-renderer.js';
import { normalizeWeatherState } from './weather-parser.js';
import { createSpindleFrontend } from './spindle-frontend.js';

export const setup = createSpindleFrontend({
    weatherStyles,
    normalizeWeatherState,
    setWeatherEffect,
});
