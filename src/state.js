export const S = {
    data: null,
    view: null,
    user: null,
    diag: null,
    emailTries: 0,
    lastFetchAt: 0,
    error: null,
    inflight: null,
    fetchGen: 0,
    manualGen: 0,
    manualBusy: false,

    anchor: null,
    areaContainer: null,
    ui: null,
    currentModel: 'Gemini',
    modelCheckAt: 0,

    mode: 'idle',
    gen: null,
    lastReply: null,
    liveTimer: 0,
    doneTimer: 0,
    doneClassTimer: 0,

    open: false,
    sticky: false,
    pinned: false,
    hovered: false,
    openTimer: 0,
    closeTimer: 0,
    closedAt: 0,
    syncedTimer: 0,

    num: {
        ses: { v: null, to: null, raf: 0 },
        wk: { v: null, to: null, raf: 0 },
    },

    themeObserver: null,
    bootObserver: null,
    areaObserver: null,
    areaObsTarget: null,
    resizeObs: null,
    resizeObsTarget: null,
    lastAnchorW: 0,

    areaTickTimer: 0,
    schedHandle: 0,
};

export const stopCache = { el: null, at: 0 };
