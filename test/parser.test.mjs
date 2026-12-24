import test from 'node:test';
import assert from 'node:assert/strict';
import {
    compute,
    findUsageInfo,
    inferTierFromFlags,
    parseTier,
    parseUsageChunks,
    scanTier,
} from '../src/parser.js';

const mkScript = (events) => `<script>${JSON.stringify({ events })}</script>`;

const SAMPLE_ENTRY_0 = {
    data: {
        viewer: {
            status: {
                rejectionReason: null,
                featureGates: {
                    canSeeUsageLimits: true,
                    canSeeHeliumToTier1Upsell: false,
                    canSeeTierHeliumLogo: false,
                },
                accountAttributes: {
                    isTier1ConsumerAccount: false,
                    isTier2ConsumerAccount: false,
                    isTierNeonConsumerAccount: false,
                },
            },
            if_can_see_usage_limits: {
                rpcs: {
                    getUsageInfo: {
                        subscriptionTier: 'TIER0',
                        pools: [
                            {
                                poolType: 'GXU_WEEKLY',
                                percentageUsed: 0.0131,
                                remainingCredits: '11937',
                                gxu: { windowRefreshesAt: '2026-12-28T21:46:53Z' },
                            },
                            {
                                poolType: 'GXU_FIVE_HOURLY',
                                percentageUsed: 0.25,
                                remainingCredits: '450',
                                gxu: { windowRefreshesAt: '2026-12-24T12:00:00Z' },
                            },
                        ],
                        useOverageAiCredits: false,
                        advancedSettings: null,
                    },
                },
                if_extra_usage_enabled: {
                    rpcs: {
                        getUsageInfo: {
                            useOverageAiCredits: false,
                            pools: [
                                { poolType: 'GXU_WEEKLY', remainingCredits: '11937' },
                                { poolType: 'GXU_FIVE_HOURLY', remainingCredits: '450' },
                            ],
                        },
                    },
                },
            },
        },
    },
    path: [],
};

const SAMPLE_ENTRY_1 = {
    data: { __typename: 'ViewerRpcs', getG1Interventions: { interventionEntries: [] } },
    path: ['viewer', 'if_can_see_g1_interventions'],
};

test('parses standard single-stream /usage SSR chunks', () => {
    const html =
        mkScript([{ id: 'usage:0', kind: 'chunk', chunk: `[${JSON.stringify(SAMPLE_ENTRY_0)}` }]) +
        mkScript([{ id: 'usage:0', kind: 'chunk', chunk: `,${JSON.stringify(SAMPLE_ENTRY_1)}` }]) +
        mkScript([{ id: 'usage:0', kind: 'chunk', chunk: ']' }, { id: 'usage:0', kind: 'complete' }]);

    const { items, streamIds } = parseUsageChunks(html);
    assert.deepEqual(streamIds, ['usage:0']);
    assert.equal(items.length, 2);

    const info = findUsageInfo(items);
    assert.equal(info.subscriptionTier, 'TIER0');
    assert.equal(info.pools.length, 2);
});

test('repairs missing comma between array elements at chunk boundary', () => {
    const c0 = `[${JSON.stringify(SAMPLE_ENTRY_0)}`;
    const c1 = `${JSON.stringify(SAMPLE_ENTRY_1)}]`;
    assert.throws(() => JSON.parse(c0 + c1), /Expected ',' or '\]' after array element/);

    const html =
        mkScript([{ id: 'usage:0', kind: 'chunk', chunk: c0 }]) +
        mkScript([{ id: 'usage:0', kind: 'chunk', chunk: c1 }]);

    const { items } = parseUsageChunks(html);
    const info = findUsageInfo(items);
    assert(info);
    assert.equal(info.pools.length, 2);
});

test('groups interleaved streams by ev.id and prioritizes usage streams', () => {
    const html =
        mkScript([{ id: 'sidebar:0', kind: 'chunk', chunk: '[{"data":{"sidebar":true}' }]) +
        mkScript([{ id: 'usage:0', kind: 'chunk', chunk: `[${JSON.stringify(SAMPLE_ENTRY_0)}` }]) +
        mkScript([{ id: 'sidebar:0', kind: 'chunk', chunk: ']' }]) +
        mkScript([{ id: 'usage:0', kind: 'chunk', chunk: `,${JSON.stringify(SAMPLE_ENTRY_1)}]` }]);

    const { items, streamIds } = parseUsageChunks(html);
    assert.deepEqual(streamIds, ['usage:0', 'sidebar:0']);
    const info = findUsageInfo(items);
    assert.equal(info.subscriptionTier, 'TIER0');
});

test('parses concatenated independent JSON arrays and truncated streams', () => {
    const concatHtml =
        mkScript([{ kind: 'chunk', chunk: JSON.stringify([SAMPLE_ENTRY_0]) }]) +
        mkScript([{ kind: 'chunk', chunk: JSON.stringify([SAMPLE_ENTRY_1]) }]);
    assert(findUsageInfo(parseUsageChunks(concatHtml).items));

    const truncatedHtml = mkScript([{ id: 'usage:0', kind: 'chunk', chunk: `[${JSON.stringify(SAMPLE_ENTRY_0)}` }]);
    assert(findUsageInfo(parseUsageChunks(truncatedHtml).items));
});

test('findUsageInfo prefers pools with numeric percentageUsed over stub pools', () => {
    const tree = {
        if_extra_usage_enabled: {
            rpcs: {
                getUsageInfo: {
                    useOverageAiCredits: false,
                    pools: [{ poolType: 'GXU_FIVE_HOURLY', remainingCredits: '600' }],
                },
            },
        },
        if_can_see_usage_limits: {
            rpcs: {
                getUsageInfo: {
                    subscriptionTier: 'TIER1',
                    pools: [{ poolType: 'GXU_FIVE_HOURLY', percentageUsed: 0.42, gxu: { windowRefreshesAt: '2026-12-24T12:00:00Z' } }],
                },
            },
        },
    };
    const info = findUsageInfo(tree);
    assert.equal(info.subscriptionTier, 'TIER1');
    assert.equal(info.pools[0].percentageUsed, 0.42);
});

test('parseTier, scanTier, inferTierFromFlags, and compute handle all tiers accurately', () => {
    assert.equal(parseTier('TIER0'), 'FREE');
    assert.equal(parseTier('TIER1'), 'PRO');
    assert.equal(parseTier('TIER2'), 'ULTRA');
    assert.equal(parseTier('TIER_NEON'), 'ULTRA_LITE');
    assert.equal(parseTier('PLUS'), 'PLUS');

    assert.equal(scanTier({ a: { subscriptionTier: 'TIER1' } }), 'PRO');
    assert.equal(
        inferTierFromFlags({
            accountAttributes: { isTier1ConsumerAccount: false, isTier2ConsumerAccount: false, isTierNeonConsumerAccount: false },
            featureGates: { canSeeTierHeliumLogo: true },
        }),
        'PLUS',
    );

    const now = Date.parse('2026-12-24T09:00:00Z');
    const info = findUsageInfo([SAMPLE_ENTRY_0]);
    const view = compute(info, null, now);
    assert.equal(view.tier, 'FREE');
    assert.equal(view.isFree, undefined);
    assert.equal(view.session.pct, 25);
    assert.equal(view.weekly.pct, 1.31);

    // Pure free account without pools
    const freeView = compute({ subscriptionTier: 'FREE', isFree: true, pools: [] }, null, now);
    assert.equal(freeView.isFree, true);
    assert.equal(freeView.tier, 'FREE');

    // Paid badge protects against accidental FREE fallback
    const paidView = compute({ subscriptionTier: 'FREE', pools: [{ poolType: 'GXU_FIVE_HOURLY', percentageUsed: 0.1 }] }, 'PRO', now);
    assert.equal(paidView.tier, 'PRO');
    assert.equal(paidView.isFree, undefined);
});
