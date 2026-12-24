const rawLang =
    (typeof document !== 'undefined' && document.documentElement?.lang) ||
    (typeof navigator !== 'undefined' && navigator.language) ||
    '';

export const lang = /^zh/i.test(rawLang) ? 'zh' : 'en';
export const LOCALE = lang === 'zh' ? 'zh-CN' : undefined;

export const VERSION = globalThis.__APP_VERSION__ ?? '2.9.1';
export const ID = 'gut';
export const SID = 'gut-style';

export const CFG = {
    maxWidth: 760,
    // 中文界面默认采用 Asia/Shanghai（避免代理节点/防指纹时区偏移）；改为 undefined 则跟随系统本地时区
    timeZone: lang === 'zh' ? 'Asia/Shanghai' : undefined,
    pollInterval: 60_000,
    hoverRefreshGap: 30_000,
    minFetchGap: 15_000,
    fetchTimeout: 12_000,
    warn: 60,
    danger: 80,
    hoverOpenDelay: 260,
    hoverCloseDelay: 240,
    // 面板关闭超过该时长后再打开，播放完整入场（进度条从 0 生长 + 数字计数）；频繁悬停只做轻量淡入
    introGap: 20_000,
    doneHold: 5_500,
    lastReplyTtl: 15 * 60_000,
    tickDelay: 150,
    sessionWindowMs: 5 * 3_600_000,
    weeklyWindowMs: 7 * 86_400_000,
};

export const I18N = {
    zh: {
        tip: 'Gemini 额度用量',
        panelTitle: '额度用量',
        refresh: '刷新用量',
        pin: '固定面板',
        unpin: '取消固定',
        sessionTitle: '当前会话',
        sessionWin: '5 小时窗口',
        weeklyTitle: '每周限额',
        weeklyWin: '7 天窗口',
        elapsedShort: (p) => `已过 ${p}%`,
        s5h: '5小时用量',
        week: '周限额',
        resetIn: (d) => `${d}后重置`,
        resetAtClock: (c) => `重置于 ${c}`,
        resetSoon: '即将重置',
        resetUnknown: '重置时间未知',
        exhausted: '额度已用尽',
        runOut: (d) => `按当前速度约 ${d}后耗尽`,
        elapsedTip: (p) => `当前时间窗口已过去 ${p}%`,
        justNow: '刚刚更新',
        agoS: (n) => `${n} 秒前`,
        agoM: (n) => `${n} 分钟前`,
        agoH: (n) => `${n} 小时前`,
        failed: '更新失败，点击重试',
        failedShort: '更新失败',
        loading: '同步中…',
        details: '用量详情',
        generating: '正在生成',
        done: '生成完成',
        syncing: '同步用量…',
        chars: (n) => `${n} 字`,
        thisReply: (p) => `本次 +${p}%`,
        lastReply: (p) => `上次 +${p}%`,
        responding: (m) => `${m} 响应中`,
        freePlan: 'Free 方案',
        freeSub: '动态配额',
        freeCap: '标准容量',
        freeSessionDesc: '动态容量 · 按需分配',
        freeWeeklyDesc: '可升级以获取高级模型配额',
        dur_m: (m) => `${m} 分钟`,
        dur_h: (h) => `${h} 小时`,
        dur_hm: (h, m) => `${h} 小时 ${m} 分钟`,
        dur_d: (d) => `${d} 天`,
        dur_dh: (d, h) => `${d} 天 ${h} 小时`,
        announceWarn: (p) => `5小时用量 ${p}%`,
        announceDanger: (p) => `额度紧张，已用 ${p}%`,
        announceExhausted: '5小时额度已用尽',
    },
    en: {
        tip: 'Gemini usage',
        panelTitle: 'Usage limits',
        refresh: 'Refresh usage',
        pin: 'Pin panel',
        unpin: 'Unpin panel',
        sessionTitle: 'Current session',
        sessionWin: '5-hour window',
        weeklyTitle: 'Weekly limit',
        weeklyWin: '7-day window',
        elapsedShort: (p) => `${p}% elapsed`,
        s5h: '5h usage',
        week: 'Weekly',
        resetIn: (d) => `Resets in ${d}`,
        resetAtClock: (c) => `Resets at ${c}`,
        resetSoon: 'Resetting soon',
        resetUnknown: 'Reset time unknown',
        exhausted: 'Limit reached',
        runOut: (d) => `At this pace, runs out in ~${d}`,
        elapsedTip: (p) => `${p}% of this window has elapsed`,
        justNow: 'Updated just now',
        agoS: (n) => `Updated ${n}s ago`,
        agoM: (n) => `Updated ${n}m ago`,
        agoH: (n) => `Updated ${n}h ago`,
        failed: 'Update failed, click to retry',
        failedShort: 'Update failed',
        loading: 'Syncing…',
        details: 'Details',
        generating: 'Generating',
        done: 'Done',
        syncing: 'Syncing usage…',
        chars: (n) => `${n} chars`,
        thisReply: (p) => `This reply +${p}%`,
        lastReply: (p) => `Last +${p}%`,
        responding: (m) => `${m} is responding`,
        freePlan: 'Free plan',
        freeSub: 'Dynamic quota',
        freeCap: 'Standard',
        freeSessionDesc: 'Dynamic capacity · As available',
        freeWeeklyDesc: 'Upgrade for higher model quotas',
        dur_m: (m) => `${m}m`,
        dur_h: (h) => `${h}h`,
        dur_hm: (h, m) => `${h}h ${m}m`,
        dur_d: (d) => `${d}d`,
        dur_dh: (d, h) => `${d}d ${h}h`,
        announceWarn: (p) => `5h usage ${p}%`,
        announceDanger: (p) => `Usage high, ${p}% used`,
        announceExhausted: '5h limit reached',
    },
};

export const t = (key, ...args) => {
    const v = I18N[lang][key] ?? I18N.en[key] ?? key;
    return typeof v === 'function' ? v(...args) : v;
};

export const TIER_LABEL = {
    PLUS: 'Plus',
    PRO: 'Pro',
    ULTRA: 'Ultra',
    ULTRA_LITE: 'Ultra Lite',
    FREE: 'Free',
};
