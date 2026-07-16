import { parseWeatherTrackers } from './weather-parser.js';

export function findLatestWeatherState(chat = []) {
    for (let index = chat.length - 1; index >= 0; index -= 1) {
        const message = chat[index];
        if (message?.is_user !== false || typeof message.mes !== 'string') continue;
        const parsed = parseWeatherTrackers(message.mes);
        if (parsed.found && parsed.state) return parsed.state;
    }
    return null;
}

export function resolveChatTransition({
    chatId,
    chat = [],
    restoreOnChatOpen = false,
    clearPermanentOnChatChange = true,
    permanentEffect = 'none',
    isChatChange = true,
}) {
    const hasOpenChat = chatId !== null && chatId !== undefined;
    const permanentChanged = isChatChange && clearPermanentOnChatChange && permanentEffect !== 'none';
    const nextPermanentEffect = permanentChanged ? 'none' : permanentEffect;
    const trackerState = hasOpenChat && restoreOnChatOpen ? findLatestWeatherState(chat) : null;
    const state = nextPermanentEffect !== 'none' ? nextPermanentEffect : trackerState;

    return {
        state,
        trackerState,
        permanentEffect: nextPermanentEffect,
        permanentChanged,
    };
}
