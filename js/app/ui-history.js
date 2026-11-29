// Roll history, favorites and persistence.

const HISTORY_MAX = 100;      // máximo de sorteios NÃO favoritos guardados (favoritos nunca são apagados)
const HISTORY_PAGE = 15;      // quantos itens aparecem por vez ("Ver mais" mostra +15)
let histFilterText = '';
let histFavOnly = false;
let histVisible = HISTORY_PAGE;
let rollHistory = [];
try { rollHistory = JSON.parse(localStorage.getItem('dbd_history') || '[]'); } catch (e) { rollHistory = []; }

/* ==========================================================================
   HISTÓRICO DE SORTEIOS
   ========================================================================== */
function trimHistory() {
    // Favoritos ficam para sempre; os demais respeitam o limite HISTORY_MAX
    let nonFav = 0;
    rollHistory = rollHistory.filter(h => h.fav || ++nonFav <= HISTORY_MAX);
}

function persistHistory() {
    // Se estourar a cota do localStorage, descarta os mais antigos que não são favoritos
    for (let tries = 0; tries < 200; tries++) {
        try { localStorage.setItem('dbd_history', JSON.stringify(rollHistory)); return; }
        catch (e) {
            let idx = -1;
            for (let i = rollHistory.length - 1; i >= 0; i--) { if (!rollHistory[i].fav) { idx = i; break; } }
            if (idx < 0) return;
            rollHistory.splice(idx, 1);
        }
    }
}

function addToHistory(result) {
    let id = Date.now();
    while (rollHistory.some(h => h.id === id)) id++;
    const entry = {
        id,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        role: result.role,
        character: result.character,
        perks: result.perks,
        item: result.item,
        date: result.date,
        fav: false
    };
    rollHistory.unshift(entry);
    trimHistory();
    persistHistory();
    renderHistory();
    return entry;
}

function historyMatches(h, text) {
    const q = norm(text);
    if (!q) return true;
    const it = h.item || EMPTY_ITEM;
    const bits = [h.character, ...(h.perks || []), it, ...(it.addons || [])]
        .filter(Boolean)
        .map(o => (o.namePt || '') + ' ' + (o.nameEn || ''));
    bits.push(h.role === 'survivor' ? 'survivor sobrevivente' : 'killer assassino');
    const hay = norm(bits.join(' '));
    return q.split(/\s+/).every(tok => hay.includes(tok));
}

function renderHistory() {
    const box = $('historyList');
    if (!box) return;
    const pt = currentLang === 'pt';

    // Rótulos que dependem do idioma
    const search = $('histSearch');
    if (search) search.placeholder = _L('Buscar no histórico (personagem, perk, item)...', 'Search history (character, perk, item)...', "Buscar en el historial (personaje, habilidad, objeto)...");
    const favLbl = $('histFavLabel');
    if (favLbl) favLbl.textContent = _L('Favoritos', 'Favorites', "Favoritos");
    const favBtn = $('histFavToggle');
    if (favBtn) {
        favBtn.setAttribute('aria-pressed', histFavOnly ? 'true' : 'false');
        const ic = favBtn.querySelector('i');
        if (ic) ic.className = (histFavOnly ? 'fa-solid' : 'fa-regular') + ' fa-star';
    }
    const clearBtn = document.querySelector('[onclick="clearHistory()"]');
    if (clearBtn) clearBtn.title = _L('Limpa o histórico (favoritos são mantidos)', 'Clears history (favorites are kept)', "Borra el historial y conserva los favoritos");

    const total = rollHistory.length;
    const list = rollHistory.filter(h => (!histFavOnly || h.fav) && historyMatches(h, histFilterText));
    $('historyCount').textContent = list.length === total ? total : `${list.length}/${total}`;

    if (!total) {
        box.innerHTML = `<div class="bd-hint">${_L('Nenhum sorteio ainda. Gire a roleta!', 'No rolls yet. Spin the roulette!', "No hay sorteos. ¡Gira la ruleta!")}</div>`;
        return;
    }
    if (!list.length) {
        const msg = histFavOnly && !histFilterText
            ? (_L('Nenhum favorito ainda. Toque na estrela de um sorteio para fixá-lo aqui.', 'No favorites yet. Tap the star on a roll to pin it here.', "Aún no hay favoritos. Pulsa la estrella de un sorteo para guardarlo aquí."))
            : (_L('Nenhum sorteio encontrado com esse filtro.', 'No rolls match this filter.', "Ningún sorteo coincide con este filtro."));
        box.innerHTML = `<div class="bd-hint">${msg}</div>`;
        return;
    }

    const shown = list.slice(0, histVisible);
    let html = shown.map(h => {
        const perks = (h.perks || []).map(p => `
            <div class="perk-diamond perk-diamond-xs" data-perk="${esc(p.id)}">
                <div class="perk-diamond-inner">${imgTag(entryImgs(p), 'w-full h-full object-contain', p.icon || 'fa-shield-halved', 'text-purple-200 text-xs')}</div>
            </div>`).join('');
        const it = h.item || EMPTY_ITEM;
        const favLabel = h.fav ? (_L('Remover dos favoritos', 'Remove from favorites', "Quitar de favoritos")) : (_L('Favoritar', 'Favorite', "Marcar como favorito"));
        return `
        <div class="bd-hist-row">
            <button type="button" class="bd-hist" data-hist-id="${h.id}" title="${_L('Voltar para esta build', 'Restore this build', "Restaurar esta configuración")}">
                <span class="bd-badge ${h.role === 'survivor' ? 'surv' : 'kill'}">${h.role === 'survivor' ? 'SURV' : 'KILL'}</span>
                <div class="char-card w-11 shrink-0${ptbCls(h.character)} flex items-center justify-center text-dbd-cyan text-lg">
                    ${imgTag(entryImgs(h.character), 'w-full h-full object-contain', h.character.icon || 'fa-user', 'text-lg')}
                </div>
                <div class="bd-hist-info">
                    <div class="bd-hist-name">${esc(nm(h.character))}</div>
                    <div class="bd-hist-sub">${esc(nm(it))}</div>
                </div>
                <div class="bd-hist-perks">${perks}</div>
                <span class="bd-hist-time">${esc(h.time || '')}</span>
            </button>
            <button type="button" class="bd-hist-fav${h.fav ? ' is-fav' : ''}" data-hist-fav="${h.id}" aria-pressed="${h.fav ? 'true' : 'false'}" title="${favLabel}" aria-label="${favLabel}">
                <i class="${h.fav ? 'fa-solid' : 'fa-regular'} fa-star"></i>
            </button>
        </div>`;
    }).join('');

    const remaining = list.length - shown.length;
    if (remaining > 0) {
        html += `<button type="button" class="bd-btn bd-btn-sm bd-hist-more" data-hist-more="1">
            <i class="fa-solid fa-chevron-down"></i> ${_L('Ver mais', 'Show more', "Mostrar más")} (${remaining})
        </button>`;
    }
    box.innerHTML = html;
}

function setHistoryFilter(text) {
    histFilterText = text || '';
    histVisible = HISTORY_PAGE;
    renderHistory();
}

function toggleHistoryFavOnly() {
    histFavOnly = !histFavOnly;
    histVisible = HISTORY_PAGE;
    renderHistory();
}

function toggleHistoryFav(id) {
    const h = rollHistory.find(x => x.id === id);
    if (!h) return;
    h.fav = !h.fav;
    if (!h.fav) trimHistory();   // ao desfavoritar, o limite volta a valer
    persistHistory();
    renderHistory();
    showToast(h.fav
        ? (_L('Sorteio favoritado!', 'Roll favorited!', "¡Sorteo añadido a favoritos!"))
        : (_L('Removido dos favoritos.', 'Removed from favorites.', "Se quitó de favoritos.")), 'info');
}

// Acha no histórico o sorteio que está na tela (mesmo personagem e mesmos perks)
function findHistoryEntryFor(res) {
    if (!res) return null;
    const key = r => (r.character && r.character.id) + '|' + (r.perks || []).map(p => p && p.id).join(',');
    const k = key(res);
    return rollHistory.find(h => h.role === res.role && key(h) === k) || null;
}

// Atalho F: favorita o sorteio atual (adiciona ao histórico se ainda não estiver lá)
function favoriteCurrentRoll() {
    if (!currentRollResult || currentRollResult.role !== currentRole) {
        showToast(_L('Gire a roleta antes de favoritar!', 'Spin the roulette before favoriting!', "¡Gira la ruleta antes de añadir a favoritos!"), 'error');
        return;
    }
    let h = findHistoryEntryFor(currentRollResult);
    if (!h) {
        h = addToHistory(currentRollResult);
        h.fav = true;
        persistHistory();
        renderHistory();
        showToast(_L('Sorteio favoritado!', 'Roll favorited!', "¡Sorteo añadido a favoritos!"), 'success');
        return;
    }
    toggleHistoryFav(h.id);
}

function bindHistoryEvents() {
    $('historyList').addEventListener('click', e => {
        const fav = e.target.closest('[data-hist-fav]');
        if (fav) { toggleHistoryFav(parseInt(fav.dataset.histFav, 10)); return; }
        if (e.target.closest('[data-hist-more]')) { histVisible += HISTORY_PAGE; renderHistory(); return; }
        const btn = e.target.closest('[data-hist-id]');
        if (!btn) return;
        const h = rollHistory.find(x => x.id === parseInt(btn.dataset.histId, 10));
        if (h) showBuildInRoulette(h);
    });
}

function clearHistory() {
    const keep = rollHistory.filter(h => h.fav);
    rollHistory = keep;
    persistHistory();
    if (!keep.length) { try { localStorage.removeItem('dbd_history'); } catch (e) {} }
    histVisible = HISTORY_PAGE;
    renderHistory();
    showToast(keep.length
        ? (_L(`Histórico limpo! ${keep.length} favorito(s) mantido(s).`, `History cleared! ${keep.length} favorite(s) kept.`, `¡Historial borrado! Se conservaron ${keep.length} favoritos.`))
        : (_L('Histórico limpo!', 'History cleared!', "¡Historial borrado!")), 'info');
}
