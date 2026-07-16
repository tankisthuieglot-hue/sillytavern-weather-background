import { setWeatherEffect } from './src/background-renderer.js';
import { parseWeatherTrackers } from './src/weather-parser.js';
import { findLatestWeatherState, resolveChatTransition } from './src/weather-lifecycle.js';

const MODULE_NAME = 'weather_background';
const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    opacity: 65,
    permanentEffect: 'none',
    restoreOnChatOpen: false,
    clearPermanentOnChatChange: true,
});
let activeTrackerState = null;

function getSettings() {
    const { extensionSettings } = SillyTavern.getContext();
    extensionSettings[MODULE_NAME] ??= {};
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
        extensionSettings[MODULE_NAME][key] ??= value;
    }
    return extensionSettings[MODULE_NAME];
}

function resolveState(trackerState) {
    const settings = getSettings();
    if (!settings.enabled) return null;
    return settings.permanentEffect === 'none' ? trackerState : settings.permanentEffect;
}

function applyOpacity() {
    document.documentElement.style.setProperty('--st-weather-opacity', String(getSettings().opacity / 100));
}

function processLastAssistantMessage() {
    const { chat } = SillyTavern.getContext();
    const message = [...(chat ?? [])].reverse().find(entry => entry?.is_user === false && typeof entry.mes === 'string');
    if (!message) return;

    const parsed = parseWeatherTrackers(message.mes);
    if (!parsed.found || !parsed.state) return;
    activeTrackerState = parsed.state;
    setWeatherEffect(resolveState(activeTrackerState));
}

function syncWeatherFromCurrentChat() {
    const { chat } = SillyTavern.getContext();
    activeTrackerState = findLatestWeatherState(chat);
    setWeatherEffect(resolveState(activeTrackerState));
}

function restoreOrClear(chatId = SillyTavern.getContext().chatId, isChatChange = true) {
    const context = SillyTavern.getContext();
    const settings = getSettings();
    setWeatherEffect(null);
    activeTrackerState = null;

    const transition = resolveChatTransition({
        chatId,
        chat: context.chat,
        restoreOnChatOpen: settings.restoreOnChatOpen,
        clearPermanentOnChatChange: settings.clearPermanentOnChatChange,
        permanentEffect: settings.permanentEffect,
        isChatChange,
    });
    activeTrackerState = transition.trackerState;

    if (transition.permanentChanged) {
        settings.permanentEffect = transition.permanentEffect;
        $('#weather-background-permanent').val(transition.permanentEffect);
        context.saveSettingsDebounced();
    }

    if (settings.enabled) setWeatherEffect(transition.state);
}

async function renderSettings() {
    const context = SillyTavern.getContext();
    $('#extensions_settings2').append(await context.renderExtensionTemplateAsync('third-party/sillytavern-weather-background', 'settings'));
    const settings = getSettings();
    $('#weather-background-enabled').prop('checked', settings.enabled);
    $('#weather-background-opacity').val(settings.opacity);
    $('#weather-background-permanent').val(settings.permanentEffect);
    $('#weather-background-restore').prop('checked', settings.restoreOnChatOpen);
    $('#weather-background-clear-permanent').prop('checked', settings.clearPermanentOnChatChange);
    $('#weather-background-opacity').on('input', () => {
        settings.opacity = Number($('#weather-background-opacity').val());
        applyOpacity();
        context.saveSettingsDebounced();
    });
    $('#weather-background-enabled, #weather-background-permanent, #weather-background-restore, #weather-background-clear-permanent').on('change', () => {
        settings.enabled = $('#weather-background-enabled').prop('checked');
        settings.permanentEffect = $('#weather-background-permanent').val();
        settings.restoreOnChatOpen = $('#weather-background-restore').prop('checked');
        settings.clearPermanentOnChatChange = $('#weather-background-clear-permanent').prop('checked');
        applyOpacity();
        setWeatherEffect(resolveState(activeTrackerState));
        context.saveSettingsDebounced();
    });
}

const { eventSource, event_types } = SillyTavern.getContext();
eventSource.on(event_types.APP_READY, async () => {
    applyOpacity();
    await renderSettings();
    restoreOrClear(SillyTavern.getContext().chatId, false);
});
eventSource.on(event_types.MESSAGE_RECEIVED, processLastAssistantMessage);
eventSource.on(event_types.MESSAGE_SWIPED, syncWeatherFromCurrentChat);
eventSource.on(event_types.MESSAGE_EDITED, syncWeatherFromCurrentChat);
eventSource.on(event_types.MESSAGE_DELETED, syncWeatherFromCurrentChat);
eventSource.on(event_types.CHAT_CHANGED, restoreOrClear);
