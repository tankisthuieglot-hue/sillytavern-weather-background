import test from 'node:test';
import assert from 'node:assert/strict';
import { findLatestWeatherState, resolveChatTransition } from '../src/weather-lifecycle.js';

test('finds the newest valid weather tracker anywhere in the chat', () => {
    const chat = [
        { is_user: false, mes: 'Old scene\n<weather>rain</weather>' },
        { is_user: true, mes: 'Time passes.' },
        { is_user: false, mes: 'Snow starts.\n<weather>snow</weather>' },
        { is_user: false, mes: 'No weather tag in the latest reply.' },
    ];

    assert.equal(findLatestWeatherState(chat), 'snow');
});

test('chat close clears weather and resets permanent effect when policy is enabled', () => {
    const transition = resolveChatTransition({
        chatId: null,
        chat: [],
        restoreOnChatOpen: true,
        clearPermanentOnChatChange: true,
        permanentEffect: 'rain',
    });

    assert.deepEqual(transition, {
        state: null,
        trackerState: null,
        permanentEffect: 'none',
        permanentChanged: true,
    });
});

test('chat switch clears permanent weather before restoring the new chat tracker', () => {
    const transition = resolveChatTransition({
        chatId: 'new-chat',
        chat: [{ is_user: false, mes: 'Ice strikes the roof.\n<weather>hail</weather>' }],
        restoreOnChatOpen: true,
        clearPermanentOnChatChange: true,
        permanentEffect: 'sunny',
    });

    assert.equal(transition.state, 'hail');
    assert.equal(transition.trackerState, 'hail');
    assert.equal(transition.permanentEffect, 'none');
});

test('global permanent weather survives chat changes when reset policy is disabled', () => {
    const transition = resolveChatTransition({
        chatId: null,
        chat: [],
        restoreOnChatOpen: true,
        clearPermanentOnChatChange: false,
        permanentEffect: 'thunderstorm',
    });

    assert.deepEqual(transition, {
        state: 'thunderstorm',
        trackerState: null,
        permanentEffect: 'thunderstorm',
        permanentChanged: false,
    });
});

test('chat without a valid tracker remains clear during restoration', () => {
    const transition = resolveChatTransition({
        chatId: 'empty-weather-chat',
        chat: [{ is_user: false, mes: 'The character mentions a rainy memory.' }],
        restoreOnChatOpen: true,
        clearPermanentOnChatChange: true,
        permanentEffect: 'none',
    });

    assert.equal(transition.state, null);
    assert.equal(transition.trackerState, null);
});

test('initial app load does not reset a saved permanent effect', () => {
    const transition = resolveChatTransition({
        chatId: 'open-chat',
        chat: [],
        restoreOnChatOpen: false,
        clearPermanentOnChatChange: true,
        permanentEffect: 'rain',
        isChatChange: false,
    });

    assert.equal(transition.permanentEffect, 'rain');
    assert.equal(transition.permanentChanged, false);
    assert.equal(transition.state, 'rain');
});
