const WEATHER_TAGS = ['weather', 'погода'];

function removeWeatherRoot() {
    document.getElementById('st-weather-background')?.remove();
}

export function createSpindleFrontend({
    weatherStyles,
    normalizeWeatherState,
    setWeatherEffect,
    removeWeatherRoot: removeRoot = removeWeatherRoot,
}) {
    return function setup(ctx) {
        const removeStyle = ctx.dom.addStyle(weatherStyles);
        const subscriptions = WEATHER_TAGS.map(tagName => ctx.messages.registerTagInterceptor(
            { tagName, removeFromMessage: true },
            payload => {
                if (payload.isUser === true) return;

                const state = normalizeWeatherState(payload.content);
                if (state) setWeatherEffect(state);
            },
        ));

        subscriptions.push(ctx.events.on('CHAT_SWITCHED', () => {
            setWeatherEffect(null);
        }));

        return () => {
            subscriptions.forEach(unsubscribe => unsubscribe());
            setWeatherEffect(null);
            removeStyle();
            removeRoot();
            ctx.dom.cleanup();
        };
    };
}
