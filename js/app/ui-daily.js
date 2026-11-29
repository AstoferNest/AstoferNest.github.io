// Daily seeded builds and challenge selection.

/* ==========================================================================
   DESAFIOS DIÁRIOS (BUILD DO DIA SURVIVOR & KILLER + 5 DESAFIOS / DIA)
   ========================================================================== */
let DAILY_CHALLENGES_100 = [];

function getTodaySeedKey() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function hashSeedString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
}

function createSeededRng(seedNum) {
    let a = seedNum >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function seededShuffle(arr, rng) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function buildDailyLoadout(role, dateKey) {
    const chars = role === 'survivor' ? initialData.survivors : initialData.killers;
    const perks = role === 'survivor' ? initialData.survivorPerks : initialData.killerPerks;
    if (!chars.length || perks.length < 4) return null;

    const rng = createSeededRng(hashSeedString(`${dateKey}|daily-build|${role}`));
    const character = chars[Math.floor(rng() * chars.length)];
    const pickedPerks = seededShuffle(perks, rng).slice(0, 4);

    let item = { ...EMPTY_ITEM };
    if (role === 'survivor') {
        const tipos = Object.keys(itemsData.surv || {});
        if (tipos.length) {
            const tipo = tipos[Math.floor(rng() * tipos.length)];
            const list = itemsData.surv[tipo] || [];
            if (list.length) {
                const chosen = list[Math.floor(rng() * list.length)];
                const pairs = addonPairs(chosen);
                const chosenAddons = seededShuffle(pairs, rng).slice(0, 2).map(a => addonEntry(a, 'itens/surv/complementos/'));
                item = {
                    id: chosen.id, legacySlug: chosen.slug_legado, namePt: chosen.nome, nameEs: chosen.nome_es,
                    nameEn: chosen.nome_en || chosen.nome,
                    rel: chosen.imagem || 'itens/surv/' + fmt(chosen.nome) + '.png',
                    icon: ITEM_TYPE_ICON[tipo] || 'fa-toolbox',
                    addons: chosenAddons
                };
            }
        }
    } else {
        const poder = getKillerPower(character);
        if (poder) {
            const pairs = addonPairs(poder);
            const chosenAddons = seededShuffle(pairs, rng).slice(0, 2).map(a => addonEntry(a, 'itens/kill/' + fmt(character.namePt) + '/'));
            item = {
                id: poder.id, legacySlug: poder.slug_legado, namePt: poder.nome, nameEs: poder.nome_es,
                nameEn: poder.nome_en || poder.nome,
                rel: poder.imagem || 'itens/kill/poderes/' + fmt(poder.nome) + '.png',
                icon: 'fa-skull',
                addons: chosenAddons
            };
        }
    }

    return {
        role,
        character,
        perks: pickedPerks,
        item,
        date: dateKey
    };
}


let dailyBuildsCache = { dateKey: '', survivor: null, killer: null };

function applyDailyBuildToRoulette(role) {
    const dateKey = getTodaySeedKey();
    const b = buildDailyLoadout(role, dateKey);
    if (!b) return;
    showBuildInRoulette(b);
}

function getTodayFiveChallenges(dateKey) {
    const rng = createSeededRng(hashSeedString(`${dateKey}|daily-challenges-100-v2`));

    const survPool = seededShuffle(DAILY_CHALLENGES_100.filter(c => c.side === 'survivor'), rng);
    const killPool = seededShuffle(DAILY_CHALLENGES_100.filter(c => c.side === 'killer'), rng);
    const bothPool = seededShuffle(DAILY_CHALLENGES_100.filter(c => c.side === 'both'), rng);

    const picked = [
        ...survPool.slice(0, 2),
        ...killPool.slice(0, 2),
        ...bothPool.slice(0, 1)
    ];

    return seededShuffle(picked, rng);
}

function renderDailyTab() {
    const grid = $('dailyBuildsGrid');
    const listBox = $('dailyChallengesList');

    if (!grid || !listBox) return;

    grid.className = 'dl-grid';

    const dateKey = getTodaySeedKey();

    const survBuild = buildDailyLoadout('survivor', dateKey);
    const killBuild = buildDailyLoadout('killer', dateKey);
    dailyBuildsCache = { dateKey, survivor: survBuild, killer: killBuild };

    const renderBuildCard = (b, labelPt, labelEn, badgeCls) => {
        if (!b) return '';
        const item = b.item || EMPTY_ITEM;
        const hasItem = item.namePt !== 'Nenhum';
        const addonsText = (item.addons || []).map(a => nm(a)).join(' · ');

        const perksHtml = b.perks.map(p => `
            <div class="dl-perk" data-perk="${esc(p.id)}">
                <div class="perk-diamond">
                    <div class="perk-diamond-inner">
                        ${imgTag(entryImgs(p), 'w-full h-full object-contain', p.icon || 'fa-shield-halved', 'text-purple-200 text-sm')}
                    </div>
                </div>
                <span class="dl-perk-name">${esc(nm(p))}</span>
            </div>
        `).join('');

        return `
        <article class="dl-card">
            <div class="dl-card-head">
                <span class="text-xs font-black uppercase tracking-wider text-white">${currentLang === 'pt' ? labelPt : labelEn}</span>
                <span class="bd-badge ${badgeCls}">${b.role.toUpperCase()}</span>
            </div>
            <div class="dl-card-body">
                <div class="dl-top">
                    <div class="dl-portrait ${ptbCls(b.character)}">
                        ${imgTag(entryImgs(b.character), 'w-full h-full object-cover', b.character.icon || 'fa-user', 'text-2xl text-dbd-cyan')}
                    </div>
                    <div class="dl-meta">
                        <div class="dl-char-name">${esc(nm(b.character))}</div>
                        <div class="dl-item-row">
                            <div class="dl-item-thumb">
                                ${hasItem
                                    ? imgTag(entryImgs(item), 'w-full h-full object-contain', item.icon || 'fa-toolbox', 'text-xs text-dbd-cyan')
                                    : '<i class="fa-solid fa-toolbox text-xs text-neutral-500"></i>'}
                            </div>
                            <div class="min-w-0">
                                <div class="text-xs font-bold text-white truncate">${esc(hasItem ? nm(item) : (_L('Nenhum', 'None', "Ninguno")))}</div>
                                ${addonsText ? `<div class="text-[11px] text-neutral-400 truncate">${esc(addonsText)}</div>` : ''}
                            </div>
                        </div>
                    </div>
                    <button type="button" onclick="applyDailyBuildToRoulette('${b.role}')" class="bd-btn bd-btn-sm">
                        <i class="fa-solid fa-eye"></i> ${_L('Ver', 'View', "Ver")}
                    </button>
                </div>
                <div class="dl-perks">
                    ${perksHtml}
                </div>
            </div>
        </article>`;
    };

    grid.innerHTML =
        renderBuildCard(survBuild, 'Build do Dia · Survivor', 'Build of the Day · Survivor', 'surv') +
        renderBuildCard(killBuild, 'Build do Dia · Killer', 'Build of the Day · Killer', 'kill');

    listBox.className = 'dl-cards-row';
    const five = getTodayFiveChallenges(dateKey);

    const wmImg = rel => `<img src="${encodeURI(IMG_LOCAL + rel)}" alt="" aria-hidden="true" onerror="this.style.display='none'">`;

    listBox.innerHTML = five.map(ch => {
        const txt = currentLang === 'pt' ? ch.pt : ch.en;
        const cardSideCls = ch.side === 'survivor'
            ? 'is-surv'
            : (ch.side === 'killer' ? 'is-kill' : 'is-both');

        const wmFile = ch.side === 'survivor'
            ? 'surv.png'
            : (ch.side === 'killer' ? 'killer.png' : 'both.png');

        return `
        <article class="dl-rule-card ${cardSideCls}">
            <div class="dl-rule-wm">
                ${wmImg(wmFile)}
            </div>
            <div class="dl-rule-content">
                <div class="dl-rule-title">${esc(txt.title)}</div>
                <p class="dl-rule-desc">${esc(txt.desc)}</p>
            </div>
        </article>`;
    }).join('');
}
