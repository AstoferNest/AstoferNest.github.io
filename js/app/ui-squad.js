// Squad controls, output and saved rounds.

/* ==========================================================================
   MODO SQUAD (4 SURVIVORS) — 4 PALCOS + LOCKS + HISTÓRICO
   ========================================================================== */
let currentSquadResult = [];
let isSquadSpinning = false;
const SQUAD_HIST_KEY = 'dbd_squad_history';
let squadHistory = [];
try { squadHistory = JSON.parse(localStorage.getItem(SQUAD_HIST_KEY) || '[]'); } catch (e) { squadHistory = []; }

function createEmptySquadLocks() {
    return [0, 1, 2, 3].map(() => ({
        char: false,
        perks: [false, false, false, false],
        item: false
    }));
}
let squadLocks = createEmptySquadLocks();

function resetSquadLocks() {
    squadLocks = createEmptySquadLocks();
}

function playSquadBeep(freq = 440) {
    const chk = $('chkSquadSound') || $('chkSound');
    if (!chk || !chk.checked) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.04);
    } catch (e) {}
}

function updateSquadSaveCount() {
    const box = $('squadSaveList');
    const lbl = $('squadSaveSelectedCount');
    if (!box || !lbl) return;
    const checks = Array.from(box.querySelectorAll('input[type="checkbox"][data-squad-idx]'));
    const checked = checks.filter(c => c.checked).length;
    lbl.textContent = _L(`${checked} de ${checks.length} selecionadas`, `${checked} of ${checks.length} selected`, `${checked} de ${checks.length} seleccionadas`);
}

function toggleAllSquadSaveChecks(state) {
    const box = $('squadSaveList');
    if (!box) return;
    box.querySelectorAll('input[type="checkbox"][data-squad-idx]').forEach(ch => {
        ch.checked = !!state;
    });
    updateSquadSaveCount();
}

function closeSaveSquadModal() {
    const modal = $('saveSquadModal');
    if (modal) modal.classList.add('hidden');
}

function saveCurrentSquad() {
    if (!Array.isArray(currentSquadResult) || currentSquadResult.length !== 4) {
        showToast(
            _L('Sorteie o Squad primeiro antes de salvar!', 'Roll the Squad first before saving!', "¡Sortea el escuadrón antes de guardar!"),
            'error'
        );
        return;
    }

    const modal = $('saveSquadModal');
    const listBox = $('squadSaveList');
    const prefixInput = $('squadSavePrefix');
    if (!modal || !listBox) return;

    if (prefixInput) prefixInput.value = '';

    listBox.innerHTML = currentSquadResult.map((m, idx) => {
        const charName = esc(nm(m.character));
        const item = m.item || EMPTY_ITEM;
        const itemName = esc(item.namePt !== 'Nenhum' ? nm(item) : (_L('Nenhum', 'None', "Ninguno")));
        const perksMini = (m.perks || []).map(p => `
            <div class="perk-diamond perk-diamond-xs" data-perk="${esc(p.id)}">
                <div class="perk-diamond-inner">
                    ${imgTag(entryImgs(p), 'w-full h-full object-contain', p.icon || 'fa-shield-halved', 'text-purple-200 text-xs')}
                </div>
            </div>
        `).join('');

        return `
            <label class="flex flex-col gap-2.5 p-3 rounded-lg bg-neutral-950 border border-neutral-800 hover:border-dbd-cyan cursor-pointer transition">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-black uppercase tracking-wider text-dbd-cyan">
                        ${_L(`Jogador ${m.player || idx + 1}`, `Player ${m.player || idx + 1}`, `Jugador ${m.player || idx + 1}`)}
                    </span>
                    <input type="checkbox" data-squad-idx="${idx}" checked onchange="updateSquadSaveCount()" class="w-4 h-4 accent-dbd-red cursor-pointer">
                </div>

                <div class="flex items-center gap-2.5">
                    <div class="char-card w-11 shrink-0${ptbCls(m.character)} flex items-center justify-center text-dbd-cyan">
                        ${imgTag(entryImgs(m.character), 'w-full h-full object-contain', m.character.icon || 'fa-user', 'text-lg')}
                    </div>
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-white truncate">${charName}</div>
                        <div class="text-[11px] text-dbd-muted truncate">${itemName}</div>
                    </div>
                </div>

                <div class="flex items-center gap-1.5 pt-1 border-t border-neutral-800/80">
                    ${perksMini}
                </div>
            </label>
        `;
    }).join('');

    updateSquadSaveCount();
    modal.classList.remove('hidden');
}

function confirmSaveSelectedSquadBuilds() {
    const listBox = $('squadSaveList');
    if (!listBox || !Array.isArray(currentSquadResult) || currentSquadResult.length !== 4) {
        closeSaveSquadModal();
        return;
    }

    const selectedIndices = Array.from(listBox.querySelectorAll('input[type="checkbox"][data-squad-idx]:checked'))
        .map(el => parseInt(el.dataset.squadIdx, 10))
        .filter(i => !Number.isNaN(i) && currentSquadResult[i]);

    if (!selectedIndices.length) {
        showToast(
            _L('Selecione ao menos 1 build do Squad para salvar!', 'Select at least 1 Squad build to save!', "¡Selecciona al menos una configuración del escuadrón!"),
            'error'
        );
        return;
    }

    const prefix = ($('squadSavePrefix')?.value || '').trim();
    const todayStr = new Date().toLocaleDateString();
    const baseTime = Date.now();

    selectedIndices.forEach((idx, order) => {
        const m = currentSquadResult[idx];
        const playerLabel = _L(`Jogador ${m.player || idx + 1}`, `Player ${m.player || idx + 1}`, `Jugador ${m.player || idx + 1}`);
        const buildName = prefix ? `${prefix} · ${playerLabel}` : playerLabel;

        savedBuilds.unshift({
            id: baseTime + order,
            name: buildName,
            role: 'survivor',
            character: m.character,
            perks: m.perks,
            item: m.item || { ...EMPTY_ITEM },
            date: todayStr
        });
    });

    persistSavedBuilds();
    renderSavedBuilds();
    closeSaveSquadModal();

    showToast(
        _L(`${selectedIndices.length} build(s) do Squad salva(s)!`, `${selectedIndices.length} Squad build(s) saved!`, `¡Se guardaron ${selectedIndices.length} configuraciones del escuadrón!`),
        'success'
    );
}

function getSquadPools() {
    const chars = RouletteRules.eligible(getActiveCharacters('survivor'), excludedCharacters, includePtb(), isPtb);
    const perks = RouletteRules.eligible(getActivePerks('survivor'), excludedPerks, includePtb(), isPtb, matchesTags);
    return { chars, perks };
}

function generateSquadOnce(chars, perks, uniqueAcrossSquad, prevSquad = null) {
    return RouletteRules.drawSquad(chars, perks, squadLocks, prevSquad, uniqueAcrossSquad,
        character => rollItem('survivor', character) || { ...EMPTY_ITEM });
}

function toggleSquadLock(playerIdx, kind, perkIdx = 0) {
    if (!currentSquadResult.length || !currentSquadResult[playerIdx]) {
        showToast(_L('Sorteie o Squad antes de travar!', 'Roll the Squad before locking!', "¡Sortea el escuadrón antes de bloquear!"), 'error');
        return;
    }
    if (kind === 'char') squadLocks[playerIdx].char = !squadLocks[playerIdx].char;
    else if (kind === 'perk') squadLocks[playerIdx].perks[perkIdx] = !squadLocks[playerIdx].perks[perkIdx];
    else if (kind === 'item') squadLocks[playerIdx].item = !squadLocks[playerIdx].item;
    renderSquad(isSquadSpinning);
}

function renderSquad(spinning = false) {
    const wrap = $('squadContainer');
    if (!wrap) return;

    const defaultIcons = ['fa-shield-halved', 'fa-bolt', 'fa-heart-pulse', 'fa-eye'];
    const hasResult = Array.isArray(currentSquadResult) && currentSquadResult.length === 4;

    const addonDetails = [];
    const oldGear = [...wrap.querySelectorAll('.sq-gear-zone')].map(zone => [...zone.querySelectorAll('[data-item-tooltip], [data-addon-tooltip]')]);
    const cells = [0, 1, 2, 3].map(sIdx => {
        const member = hasResult ? currentSquadResult[sIdx] : null;
        const lk = squadLocks[sIdx] || { char: false, perks: [false, false, false, false], item: false };

        const charName = member ? esc(nm(member.character)) : '--';
        const charCands = member ? entryImgs(member.character) : [];
        const charHtml = member
            ? imgTag(charCands, 'w-full h-full object-cover', member.character.icon || 'fa-user', 'text-4xl text-dbd-cyan')
            : '<i class="fa-solid fa-user-ninja text-4xl text-neutral-600"></i>';

        const perksHtml = [0, 1, 2, 3].map(pIdx => {
            const p = member && member.perks ? member.perks[pIdx] : null;
            const pLocked = !!lk.perks[pIdx];
            const pName = p ? esc(nm(p)) : `Slot ${pIdx + 1}`;
            const pCands = p ? entryImgs(p) : [];

            return `
                <div class="sq-perk-slot ${pLocked ? 'bd-slot-locked' : ''}" ${p ? `data-perk="${esc(p.id)}"` : ''}>
                    <div class="perk-diamond ${p ? '' : 'is-empty'} ${spinning && !pLocked ? 'is-perk-spinning' : ''}">
                        <div class="perk-diamond-inner">
                            ${p
                                ? imgTag(pCands, 'w-full h-full object-contain', p.icon || 'fa-shield-halved', 'text-purple-200 text-lg')
                                : `<i class="fa-solid ${defaultIcons[pIdx]} text-lg text-purple-300"></i>`}
                        </div>
                    </div>
                    <span class="sq-perk-label">${pName}</span>
                    <button type="button" onclick="toggleSquadLock(${sIdx}, 'perk', ${pIdx})"
                        class="bd-lock ${pLocked ? 'locked' : ''}"
                        aria-pressed="${pLocked ? 'true' : 'false'}"
                        title="${pLocked ? (_L('Destravar', 'Unlock', "Desbloquear")) : (_L('Travar', 'Lock', "Bloquear"))}">
                        <i class="fa-solid ${pLocked ? 'fa-lock' : 'fa-lock-open'}"></i>
                    </button>
                </div>`;
        }).join('');

        const item = member?.item || EMPTY_ITEM;
        const hasItem = !!member && item.namePt !== 'Nenhum';
        const itemName = member ? esc(hasItem ? nm(item) : (_L('Nenhum', 'None', "Ninguno"))) : (_L('Nenhum', 'None', "Ninguno"));
        const addons = member && Array.isArray(item.addons) ? item.addons.slice(0, 2) : [];

        const addonsHtml = [0, 1].map(aIdx => {
            const a = addonDetailsFor(addons[aIdx], member?.character, item, 'survivor');
            addonDetails.push(a);
            const aName = a ? esc(nm(a)) : `Add-on ${aIdx + 1}`;
            return `
                <div class="sq-addon-slot" title="${a && descriptionFor(a) ? '' : aName}">
                    <div class="sq-addon-box" data-addon-tooltip>
                        <img alt="" class="w-full h-full object-contain hidden">
                        <i class="fa-solid fa-puzzle-piece text-xs text-neutral-500"></i>
                    </div>
                    <span class="sq-mini-name">${aName}</span>
                </div>`;
        }).join('');

        return `
        <article class="sq-panel">
            <div class="sq-panel-head">
                <span class="sq-char-sub">${_L(`JOGADOR ${sIdx + 1}`, `PLAYER ${sIdx + 1}`, `JUGADOR ${sIdx + 1}`)}</span>
                <span class="bd-badge surv">SURVIVOR</span>
            </div>

            <div class="sq-panel-body">
                <div class="sq-char-col">
                    <div class="sq-char-frame ${lk.char ? 'bd-char-locked' : ''} ${spinning && !lk.char ? 'spinning-reel' : ''}">
                        ${charHtml}
                    </div>
                    <div>
                        <div class="sq-char-title">${charName}</div>
                        <div class="sq-char-sub">SURVIVOR</div>
                        <button type="button" onclick="toggleSquadLock(${sIdx}, 'char')"
                            class="bd-lock ${lk.char ? 'locked' : ''}"
                            aria-pressed="${lk.char ? 'true' : 'false'}"
                            title="${lk.char ? (_L('Destravar', 'Unlock', "Desbloquear")) : (_L('Travar', 'Lock', "Bloquear"))}">
                            <i class="fa-solid ${lk.char ? 'fa-lock' : 'fa-lock-open'}"></i>
                        </button>
                    </div>
                </div>

                <div class="sq-main-col">
                    <div class="sq-perks-zone">
                        <div class="sq-perks-grid">
                            ${perksHtml}
                        </div>
                    </div>

                    <div class="sq-gear-zone ${lk.item ? 'is-locked' : ''}">
                        <div class="sq-item-group">
                            <div data-item-tooltip class="sq-item-box ${spinning && !lk.item ? 'is-item-drawing' : ''}">
                                <img alt="" class="w-full h-full object-contain hidden">
                                <i class="fa-solid fa-toolbox text-lg text-neutral-500"></i>
                            </div>
                            <div>
                                <div class="dbd-section-label">${_L('ITEM / PODER', 'ITEM / POWER', "OBJETO / PODER")}</div>
                                <div class="text-xs font-bold text-white mt-0.5 sq-item-name">${itemName}</div>
                                <button type="button" onclick="toggleSquadLock(${sIdx}, 'item')"
                                    class="bd-lock ${lk.item ? 'locked' : ''}"
                                    aria-pressed="${lk.item ? 'true' : 'false'}"
                                    title="${lk.item ? (_L('Destravar', 'Unlock', "Desbloquear")) : (_L('Travar', 'Lock', "Bloquear"))}">
                                    <i class="fa-solid ${lk.item ? 'fa-lock' : 'fa-lock-open'}"></i>
                                </button>
                            </div>
                        </div>

                        <div class="sq-addons-group">
                            ${addonsHtml}
                        </div>
                    </div>
                </div>
            </div>
        </article>`;
    });

    wrap.innerHTML = cells.join('');
    wrap.querySelectorAll('.sq-gear-zone').forEach((zone, i) => {
        const drawing = spinning && !squadLocks[i]?.item;
        const item = currentSquadResult[i]?.item;
        const boxes = [...zone.querySelectorAll('[data-item-tooltip], [data-addon-tooltip]')];
        boxes.forEach((box, j) => {
            const previous = oldGear[i]?.[j];
            if (previous) { box.replaceWith(previous); boxes[j] = previous; }
        });
        const [itemBox, ...addonBoxes] = boxes;
        renderGearImages(itemBox, item, itemBox.querySelector('img'), addonBoxes.map(box => box.querySelector('img')), drawing);
        bindItemDetails(itemBox, drawing ? null : item, 'survivor');
        addonBoxes.forEach((box, j) => bindAddonDetails(box, drawing ? null : addonDetails[i * 2 + j]));
    });
}

function addSquadToHistory(squad) {
    if (!Array.isArray(squad) || squad.length !== 4) return;
    squadHistory.unshift({
        id: Date.now(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: new Date().toLocaleDateString(),
        members: squad.map(m => ({
            player: m.player,
            character: m.character,
            perks: m.perks,
            item: m.item
        }))
    });
    squadHistory = squadHistory.slice(0, HISTORY_MAX);
    try { localStorage.setItem(SQUAD_HIST_KEY, JSON.stringify(squadHistory)); } catch (e) {}
    renderSquadHistory();
}

function renderSquadHistory() {
    const box = $('squadHistoryList');
    if (!box) return;
    const countEl = $('squadHistoryCount');
    if (countEl) countEl.textContent = squadHistory.length;

    if (!squadHistory.length) {
        box.innerHTML = `<div class="bd-hint">${_L('Nenhum sorteio de Squad ainda. Clique em SORTEAR SQUAD!', 'No squad rolls yet. Click ROLL SQUAD!', "Aún no hay sorteos del escuadrón. ¡Pulsa SORTEAR ESCUADRÓN!")}</div>`;
        return;
    }

    box.innerHTML = squadHistory.map((h, i) => {
        const namesSummary = (h.members || []).map(m => esc(nm(m.character))).join(' · ');
        const allPerks = (h.members || []).flatMap(m => m.perks || []).slice(0, 8);
        const perksHtml = allPerks.map(p => `
            <div class="perk-diamond perk-diamond-xs" data-perk="${esc(p.id)}">
                <div class="perk-diamond-inner">${imgTag(entryImgs(p), 'w-full h-full object-contain', p.icon || 'fa-shield-halved', 'text-purple-200 text-xs')}</div>
            </div>`).join('');

        return `
        <button type="button" class="bd-hist" data-squad-hist="${i}" title="${_L('Restaurar este Squad', 'Restore this Squad', "Restaurar este escuadrón")}">
            <span class="bd-badge surv">SQUAD</span>
            <div class="bd-hist-info">
                <div class="bd-hist-name">${namesSummary}</div>
                <div class="bd-hist-sub">${_L('4 Survivors', '4 Survivors', "4 supervivientes")}</div>
            </div>
            <div class="bd-hist-perks">${perksHtml}</div>
            <span class="bd-hist-time">${esc(h.time || '')}</span>
        </button>`;
    }).join('');
}

function clearSquadHistory() {
    squadHistory = [];
    try { localStorage.removeItem(SQUAD_HIST_KEY); } catch (e) {}
    renderSquadHistory();
    showToast(_L('Histórico do Squad limpo!', 'Squad history cleared!', "¡Historial del escuadrón borrado!"), 'info');
}

function spinSquadRoulette() {
    if (isSquadSpinning) return;

    const { chars, perks } = getSquadPools();
    const uniqueAcrossSquad = $('chkSquadUniquePerks') ? $('chkSquadUniquePerks').checked : true;

    if (!chars.length) {
        showToast(_L('Nenhum Survivor ativo no acervo!', 'No active Survivors in pool!', "¡No hay supervivientes activos!"), 'error');
        return;
    }

    if (perks.length < 4 || (uniqueAcrossSquad && perks.length < 16)) {
        showToast(
            _L('Poucos perks ativos para montar o Squad sem repetição. Ative mais perks ou desmarque a opção.', 'Not enough active perks to roll a non-repeating squad. Enable more perks or uncheck the option.', "No hay suficientes habilidades activas para evitar repeticiones. Activa más habilidades o desmarca la opción."),
            'error'
        );
        return;
    }

    const baseSnapshot = currentSquadResult.length === 4 ? currentSquadResult : null;
    isSquadSpinning = true;
    const btn = $('btnSpinSquad');
    if (btn) {
        btn.disabled = true;
        btn.classList.add('opacity-50', 'cursor-not-allowed');
    }

    let steps = 14;
    let speed = 55;

    function tick() {
        playSquadBeep(340 + (14 - steps) * 18);
        currentSquadResult = generateSquadOnce(chars, perks, uniqueAcrossSquad, baseSnapshot);
        renderSquad(true);

        steps--;
        if (steps > 0) {
            speed += 11;
            setTimeout(tick, speed);
        } else {
            currentSquadResult = generateSquadOnce(chars, perks, uniqueAcrossSquad, baseSnapshot);
            renderSquad(false);
            isSquadSpinning = false;
            if (btn) {
                btn.disabled = false;
                btn.classList.remove('opacity-50', 'cursor-not-allowed');
            }
            addSquadToHistory(currentSquadResult);
            playSquadBeep(880);
            showToast(_L('Squad sorteado!', 'Squad rolled!', "¡Escuadrón sorteado!"), 'success');
        }
    }

    tick();
}

function initSquadMode() {
    renderSquad(false);
    renderSquadHistory();
    const histBox = $('squadHistoryList');
    if (histBox && !histBox.dataset.bound) {
        histBox.dataset.bound = '1';
        histBox.addEventListener('click', e => {
            const btn = e.target.closest('[data-squad-hist]');
            if (!btn) return;
            const h = squadHistory[parseInt(btn.dataset.squadHist, 10)];
            if (!h || !Array.isArray(h.members) || h.members.length !== 4) return;
            resetSquadLocks();
            currentSquadResult = h.members.map(m => ({ ...m }));
            renderSquad(false);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
}

async function renderSquadCanvas(squad) {
    const W = 1200, H = 760;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');

    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0b0c0f');
    grad.addColorStop(1, '#12141a');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    const font = (w, px) => `${w} ${px}px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif`;
    const dispFont = (w, px) => `${w} ${px}px "Barlow Condensed", "Segoe UI", Arial, sans-serif`;
    g.textBaseline = 'alphabetic';

    g.textAlign = 'left';
    g.font = dispFont(800, 30);
    g.fillStyle = '#b91c28';
    g.fillText('ROLETA', 36, 48);
    const rw = g.measureText('ROLETA ').width;
    g.fillStyle = '#eceae4';
    g.fillText('DE PERKS · SQUAD', 36 + rw, 48);

    const [bgImg, frame] = await Promise.all([
        loadImg(imgPaths('personagens/fundo_pdbd.png')),
        loadImg(imgPaths('perk_purple.png'))
    ]);

    const cardsData = await Promise.all(squad.map(async m => {
        const item = m.item || EMPTY_ITEM;
        const hasItem = item.namePt !== 'Nenhum';
        const addons = (item.addons || []).slice(0, 2);
        const [charImg, itemImg, addon0Img, addon1Img, ...perkImgs] = await Promise.all([
            loadImg(entryImgs(m.character)),
            hasItem ? loadImg(entryImgs(item)) : Promise.resolve(null),
            addons[0] ? loadImg(entryImgs(addons[0])) : Promise.resolve(null),
            addons[1] ? loadImg(entryImgs(addons[1])) : Promise.resolve(null),
            ...m.perks.map(p => loadImg(entryImgs(p)))
        ]);
        return { m, item, hasItem, addons, charImg, itemImg, addonImgs: [addon0Img, addon1Img], perkImgs };
    }));

    const cols = 2, padX = 36, topY = 74, gapX = 24, gapY = 20;
    const cardW = (W - padX * 2 - gapX) / cols;
    const cardH = (H - topY - 44 - gapY) / 2;

    const drawBox = (x, y, s, img, radius = 8) => {
        roundRectPath(g, x, y, s, s, radius);
        g.fillStyle = '#0e1015';
        g.fill();
        g.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        g.lineWidth = 1.5;
        g.stroke();
        if (img) drawContain(g, img, x + 5, y + 5, s - 10, s - 10);
    };

    cardsData.forEach((d, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = padX + col * (cardW + gapX);
        const y = topY + row * (cardH + gapY);

        roundRectPath(g, x, y, cardW, cardH, 10);
        g.fillStyle = '#12141a';
        g.fill();
        g.strokeStyle = 'rgba(255, 255, 255, 0.10)';
        g.lineWidth = 1.5;
        g.stroke();

        // Cabeçalho do jogador
        g.textAlign = 'left';
        g.font = font(700, 12);
        g.fillStyle = '#6ba3be';
        g.fillText((_L(`JOGADOR ${d.m.player}`, `PLAYER ${d.m.player}`, `JUGADOR ${d.m.player}`)), x + 18, y + 25);

        // Retrato
        const charX = x + 18, charY = y + 36, charW = 78, charH = 112;
        if (bgImg) drawContain(g, bgImg, charX, charY, charW, charH);
        if (d.charImg) drawContain(g, d.charImg, charX, charY, charW, charH);

        // Nome do personagem + Item
        const infoX = x + 110;
        g.fillStyle = '#eceae4';
        g.font = dispFont(700, 22);
        g.fillText(nm(d.m.character).toUpperCase(), infoX, y + 58, cardW - 128);

        g.fillStyle = '#8e95a5';
        g.font = font(600, 12);
        const itemLabel = d.hasItem ? nm(d.item) : (_L('Nenhum', 'None', "Ninguno"));
        g.fillText((_L('Item: ', 'Item: ', "Objeto: ")) + itemLabel, infoX, y + 78, cardW - 128);

        // Caixa do Item + 2 Add-ons ao lado
        drawBox(infoX, y + 88, 52, d.itemImg, 6);

        [0, 1].forEach(aIdx => {
            const add = d.addons[aIdx];
            const ax = infoX + 64 + aIdx * 96;
            const ay = y + 88;
            drawBox(ax, ay, 44, d.addonImgs[aIdx], 6);

            g.textAlign = 'left';
            g.font = font(600, 11);
            g.fillStyle = add ? '#cfd5e2' : '#646b7a';
            const addName = add ? nm(add) : `Add-on ${aIdx + 1}`;
            drawCenteredLines(g, addName, ax + 22, ay + 56, 88, 2, 13);
        });

        // 4 Perks
        const perkSize = 84;
        const pGap = (cardW - 36 - 4 * perkSize) / 3;
        d.m.perks.forEach((p, i) => {
            const px = x + 18 + i * (perkSize + pGap);
            const py = y + 170;
            if (frame) g.drawImage(frame, px, py, perkSize, perkSize);
            if (d.perkImgs[i]) {
                const is = perkSize * PERK_ICON_SCALE;
                drawContain(g, d.perkImgs[i], px + (perkSize - is) / 2, py + (perkSize - is) / 2, is, is);
            }
            g.textAlign = 'center';
            g.fillStyle = '#eceae4';
            g.font = font(600, 12);
            drawCenteredLines(g, nm(p), px + perkSize / 2, py + perkSize + 16, perkSize + 8, 2, 14);
        });
    });

    g.textAlign = 'right';
    g.font = font(600, 13);
    g.fillStyle = '#646b7a';
    g.fillText(location.host || 'Roleta de Perks', W - 36, H - 16);

    return c;
}

async function shareSquadImage() {
    if (!currentSquadResult.length) {
        showToast(_L('Sorteie o Squad antes de gerar a imagem!', 'Roll the Squad first!', "¡Sortea el escuadrón primero!"), 'error');
        return;
    }
    showToast(_L('Gerando imagem do Squad...', 'Generating Squad image...', "Generando imagen del escuadrón..."), 'info');
    try {
        const canvas = await renderSquadCanvas(currentSquadResult);
        const blob = await new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('blob')), 'image/png'));
        if (lastImage.url) URL.revokeObjectURL(lastImage.url);
        lastImage = { blob, url: URL.createObjectURL(blob), name: `roleta-perks-squad-${Date.now()}.png` };
        $('imgPreview').src = lastImage.url;
        let canNative = false;
        try { canNative = !!(navigator.canShare && navigator.canShare({ files: [new File([blob], lastImage.name, { type: 'image/png' })] })); } catch (e) {}
        $('imgBtnShare').style.display = canNative ? '' : 'none';
        $('imageModal').classList.remove('hidden');
    } catch (e) {
        console.error(e);
        showToast(_L('Não foi possível gerar a imagem.', 'Could not generate the image.', "No se pudo generar la imagen."), 'error');
    }
}
