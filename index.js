import { setWeatherEffect } from './src/background-renderer.js';
import { parseWeatherTrackers } from './src/weather-parser.js';
import { findLatestWeatherState, resolveChatTransition } from './src/weather-lifecycle.js';

const MODULE_NAME = 'weather_background';
const EXTENSION_VERSION = '0.1.2';
const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    opacity: 65,
    permanentEffect: 'none',
    restoreOnChatOpen: false,
    clearPermanentOnChatChange: true,
    mobileMode: false,
});
let activeTrackerState = null;
let latestDiagnostics = '';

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

function collectWeatherDiagnostics() {
    const settings = getSettings();
    const root = document.getElementById('st-weather-background');
    const chat = document.getElementById('chat');
    if (!root) {
        return `version=${EXTENSION_VERSION} | state=missing | mode=${settings.mobileMode ? 'on' : 'off'} | root=no | viewport=${window.innerWidth}x${window.innerHeight}\nUA=${navigator.userAgent}`;
    }

    const rect = root.getBoundingClientRect();
    const rootStyle = getComputedStyle(root);
    const particle = root.querySelector('.weather-particle')
        ?? root.querySelector('.weather-cloud')
        ?? root.querySelector('.weather-glow');
    const particleStyle = particle ? getComputedStyle(particle) : null;
    const chatBackground = chat ? getComputedStyle(chat).backgroundColor : 'missing';
    const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const summary = [
        `version=${EXTENSION_VERSION}`,
        `state=${root.dataset.weather ?? 'missing'}`,
        `mode=${settings.mobileMode ? 'on' : 'off'}`,
        `host=${root.parentElement?.id || root.parentElement?.tagName || 'none'}`,
        `connected=${root.isConnected}`,
        `rect=${Math.round(rect.width)}x${Math.round(rect.height)}`,
        `children=${root.children.length}`,
        `display=${rootStyle.display}`,
        `visibility=${rootStyle.visibility}`,
        `opacity=${rootStyle.opacity}`,
        `position=${rootStyle.position}`,
        `z=${rootStyle.zIndex}`,
        `animation=${particleStyle?.animationName || 'none'}`,
        `reducedMotion=${reducedMotion ? 'yes' : 'no'}`,
        `chatBackground=${chatBackground}`,
        `viewport=${window.innerWidth}x${window.innerHeight}`,
    ].join(' | ');
    return `${summary}\nUA=${navigator.userAgent}`;
}

function updateDiagnostics() {
    latestDiagnostics = collectWeatherDiagnostics();
    $('#weather-background-diagnostics').text(latestDiagnostics);
}

function applyWeatherEffect(state) {
    setWeatherEffect(state, { mobileMode: getSettings().mobileMode });
    updateDiagnostics();
}

function processLastAssistantMessage() {
    const { chat } = SillyTavern.getContext();
    const message = [...(chat ?? [])].reverse().find(entry => entry?.is_user === false && typeof entry.mes === 'string');
    if (!message) return;

    const parsed = parseWeatherTrackers(message.mes);
    if (!parsed.found || !parsed.state) return;
    activeTrackerState = parsed.state;
    applyWeatherEffect(resolveState(activeTrackerState));
}

function syncWeatherFromCurrentChat() {
    const { chat } = SillyTavern.getContext();
    activeTrackerState = findLatestWeatherState(chat);
    applyWeatherEffect(resolveState(activeTrackerState));
}

function restoreOrClear(chatId = SillyTavern.getContext().chatId, isChatChange = true) {
    const context = SillyTavern.getContext();
    const settings = getSettings();
    applyWeatherEffect(null);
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

    if (settings.enabled) applyWeatherEffect(transition.state);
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
    $('#weather-background-mobile-mode').prop('checked', settings.mobileMode);
    updateDiagnostics();
    $('#weather-background-opacity').on('input', () => {
        settings.opacity = Number($('#weather-background-opacity').val());
        applyOpacity();
        updateDiagnostics();
        context.saveSettingsDebounced();
    });
    $('#weather-background-enabled, #weather-background-permanent, #weather-background-restore, #weather-background-clear-permanent, #weather-background-mobile-mode').on('change', () => {
        settings.enabled = $('#weather-background-enabled').prop('checked');
        settings.permanentEffect = $('#weather-background-permanent').val();
        settings.restoreOnChatOpen = $('#weather-background-restore').prop('checked');
        settings.clearPermanentOnChatChange = $('#weather-background-clear-permanent').prop('checked');
        settings.mobileMode = $('#weather-background-mobile-mode').prop('checked');
        applyOpacity();
        applyWeatherEffect(resolveState(activeTrackerState));
        context.saveSettingsDebounced();
    });
    $('#weather-background-copy-diagnostics').on('click', async () => {
        updateDiagnostics();
        try {
            const writePromise = navigator.clipboard?.writeText(latestDiagnostics);
            if (!writePromise) throw new Error('Clipboard API unavailable');
            await writePromise;
        } catch {
            $('#weather-background-diagnostics').text(`${latestDiagnostics}\nCopy unavailable: select this text manually.`);
        }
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
