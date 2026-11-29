/* Shared draw rules. Data loading, labels and animation live in the callers. */
(function (root, factory) {
    const rules = factory();
    if (typeof module === 'object' && module.exports) module.exports = rules;
    else root.RouletteRules = rules;
})(globalThis, function () {
    'use strict';

    function pick(entries, rng = Math.random) {
        return entries[Math.floor(rng() * entries.length)];
    }

    function shuffle(entries, rng = Math.random) {
        const result = [...entries];
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    function eligible(entries, excludedIds, includePtb, ptb, matches = () => true) {
        return entries.filter(entry => !excludedIds.has(entry.id) && (includePtb || !ptb(entry)) && matches(entry));
    }

    function drawItem(role, characterKey, survivorItems, killerItems, rng = Math.random) {
        let item;
        let type;
        if (role === 'survivor') {
            const types = Object.keys(survivorItems).filter(key => survivorItems[key].length);
            type = pick(types, rng);
            item = type === undefined ? null : pick(survivorItems[type], rng);
        } else {
            item = killerItems[characterKey]?.[0];
        }
        if (!item) return null;
        const addonIndices = shuffle((item.addons || item.complementos || []).map((_, i) => i), rng).slice(0, 2);
        return { item, type, addonIndices };
    }

    function planPerks(entries, previous, rolling, rng = Math.random) {
        const fixed = rolling.map((roll, i) => roll ? null : previous?.[i] || null);
        const lockedIds = new Set(fixed.filter(Boolean).map(perk => perk.id));
        const pool = entries.filter(perk => {
            if (lockedIds.has(perk.id)) return false;
            lockedIds.add(perk.id);
            return true;
        });
        const rollingSlots = [];
        const emptyFixed = [];
        rolling.forEach((roll, i) => {
            if (roll) rollingSlots.push(i);
            else if (!fixed[i]) emptyFixed.push(i);
        });
        if (pool.length < rollingSlots.length + emptyFixed.length) return null;

        const fillers = shuffle(pool, rng).slice(0, emptyFixed.length);
        emptyFixed.forEach((slot, i) => { fixed[slot] = fillers[i]; });
        const filledIds = new Set(fillers.map(perk => perk.id));
        const rollPool = pool.filter(perk => !filledIds.has(perk.id));
        const picks = shuffle(rollPool, rng);
        const final = [...fixed];
        rollingSlots.forEach((slot, i) => { final[slot] = picks[i]; });
        return { fixed, rollingSlots, rollPool, final };
    }

    function classPools(entries, classes, getClass) {
        return classes.map(slot => entries.filter(entry => getClass(entry) === slot));
    }

    function drawClassPerks(pools, rolling, previous, rng = Math.random) {
        return pools.map((pool, i) => rolling[i] ? pick(pool, rng) : previous?.[i]);
    }

    function drawSquad(chars, perks, locks, previous, uniqueAcrossSquad, drawSurvivorItem, rng = Math.random) {
        const usedChars = new Set();
        const usedPerks = new Set();

        if (previous?.length === locks.length) {
            previous.forEach((member, i) => {
                if (locks[i].char && member?.character) usedChars.add(member.character.id);
                if (uniqueAcrossSquad) {
                    member?.perks?.forEach((perk, j) => {
                        if (locks[i].perks[j] && perk) usedPerks.add(perk.id);
                    });
                }
            });
        }

        return locks.map((lock, i) => {
            const member = previous?.[i];
            let character = lock.char && member?.character;
            if (!character) {
                const unused = chars.filter(entry => !usedChars.has(entry.id));
                character = pick(unused.length ? unused : chars, rng);
                if (chars.length >= locks.length && character) usedChars.add(character.id);
            }

            const fixed = lock.perks.map((locked, j) => locked && member?.perks?.[j] || null);
            const kept = new Set(fixed.filter(Boolean).map(perk => perk.id));
            const available = perks.filter(perk => !kept.has(perk.id));
            const unused = uniqueAcrossSquad ? available.filter(perk => !usedPerks.has(perk.id)) : available;
            const needed = fixed.filter(perk => !perk).length;
            // When there are too few across players, reuse is allowed between players.
            const candidates = shuffle(unused.length < needed ? available : unused, rng);
            let next = 0;
            const chosen = fixed.map(perk => perk || candidates[next++]);
            if (uniqueAcrossSquad) chosen.forEach(perk => { if (perk) usedPerks.add(perk.id); });
            const item = lock.item && member?.item || drawSurvivorItem(character);
            return { player: i + 1, character, perks: chosen, item };
        });
    }

    return { pick, shuffle, eligible, drawItem, planPerks, classPools, drawClassPerks, drawSquad };
});

