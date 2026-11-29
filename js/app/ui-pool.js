// The draw pool dialog, eligibility switches and persisted selection.

let poolSection = 'characters';
let poolRole = null;

let excludedCharacters = new Set();
let excludedPerks = new Set();

const POOL_KEY = 'dbd_pool_filters';

function openPool(role = currentRole) {
    const dialog = $('poolDialog');
    if (dialog.open) return;
    poolRole = role;
    poolSection = 'characters';
    $('inputSearch').value = '';
    $('poolFeedback').textContent = '';
    dialog.showModal();
    renderPool();
}

function setPoolSection(section) {
    poolSection = section;
    $('poolPanel').scrollTop = 0;
    $('inputSearch').value = '';
    $('poolFeedback').textContent = '';
    renderPool();
    $(section === 'characters' ? 'poolCharactersTab' : 'poolPerksTab').focus();
}

function renderPool() {
    const perks = getActivePerks();
    const active = perks.filter(p => !excludedPerks.has(p.id)).length;
    const pct = perks.length ? Math.round(active / perks.length * 100) : 0;
    $('txtPoolStatus').textContent = _L(`${pct}% dos Perks Ativos (${active})`, `${pct}% of Perks Active (${active})`, `${pct} % de habilidades activas (${active})`);
    renderTagChips();
    if (!$('poolDialog').open) return;

    const role = poolRole || currentRole;
    const characters = poolSection === 'characters';
    const set = characters ? excludedCharacters : excludedPerks;
    const entries = characters ? getActiveCharacters(role) : getActivePerks(role);
    const grid = $('characterPoolContainer');
    const focusId = grid.contains(document.activeElement) ? document.activeElement.dataset.poolEntry : null;
    const panel = $('poolPanel');
    const scroll = panel.scrollTop;
    const query = norm($('inputSearch').value);
    const filter = entry => [entry.namePt, entry.nameEn, entry.nameEs].some(name => norm(name).includes(query));
    const visible = entries.filter(filter).sort((a, b) => nm(a).localeCompare(nm(b), languageCodes[currentLang]));

    $('poolRoleLabel').textContent = role === 'killer' ? _L('Assassinos', 'Killers', 'Asesinos') : _L('Sobreviventes', 'Survivors', 'Supervivientes');
    $('poolHint').textContent = characters
        ? _L('Clique no retrato para ativar ou desativar o personagem e todas as perks dele.', 'Select a portrait to enable or disable the character and all their perks.', 'Selecciona un retrato para activar o desactivar el personaje y todas sus habilidades.')
        : _L('Clique em uma perk para incluí-la ou tirá-la do sorteio. As cinzas estão desativadas.', 'Select a perk to include or exclude it. Gray perks are disabled.', 'Selecciona una habilidad para incluirla o excluirla. Las habilidades grises están desactivadas.');
    ['poolCharactersTab', 'poolPerksTab'].forEach((id, i) => {
        const selected = characters === (i === 0);
        $(id).setAttribute('aria-selected', String(selected));
        $(id).tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', characters ? 'poolCharactersTab' : 'poolPerksTab');
    $('charCountTag').textContent = _L('Ativos', 'Enabled', 'Activos') + ' ' + entries.filter(e => !set.has(e.id)).length + ' / ' + entries.length;

    grid.innerHTML = visible.length ? visible.map(entry => {
        const off = set.has(entry.id);
        const image = imgTag(entryImgs(entry), 'pool-entry-image', entry.icon || (characters ? 'fa-user' : 'fa-gem'), 'text-lg');
        return `<button type="button" class="pool-entry${off ? ' is-excluded' : ''}" data-pool-entry="${esc(entry.id)}" aria-pressed="${!off}">
            <span class="pool-entry-art ${characters ? 'pool-portrait' : 'pool-perk'}">${image}</span>
            <span class="pool-entry-label">${esc(nm(entry))}</span>${off ? '<span class="pool-entry-x" aria-hidden="true">×</span>' : ''}
        </button>`;
    }).join('') : `<p class="pool-hint">${_L('Nenhum resultado.', 'No results.', 'No hay resultados.')}</p>`;
    if (focusId) [...grid.children].find(el => el.dataset.poolEntry === focusId)?.focus({ preventScroll: true });
    panel.scrollTop = scroll;
}

function togglePoolEntry(id) {
    const role = poolRole || currentRole;
    if (poolSection === 'characters') {
        const enable = excludedCharacters.has(id);
        if (enable) excludedCharacters.delete(id);
        else excludedCharacters.add(id);
        for (const perk of getActivePerks(role)) {
            if (perk.ownerId !== id) continue;
            if (enable) excludedPerks.delete(perk.id);
            else excludedPerks.add(perk.id);
        }
    } else if (excludedPerks.has(id)) {
        excludedPerks.delete(id);
    } else {
        excludedPerks.add(id);
    }
    renderPool();
}

function toggleAllPool(enable) {
    const role = poolRole || currentRole;
    if (poolSection === 'characters') {
        const chars = getActiveCharacters(role);
        const owners = new Set(chars.map(c => c.id));
        for (const id of owners) {
            if (enable) excludedCharacters.delete(id);
            else excludedCharacters.add(id);
        }
        getActivePerks(role).filter(perk => owners.has(perk.ownerId)).forEach(perk => {
            if (enable) excludedPerks.delete(perk.id);
            else excludedPerks.add(perk.id);
        });
    } else {
        for (const perk of getActivePerks(role)) {
            if (enable) excludedPerks.delete(perk.id);
            else excludedPerks.add(perk.id);
        }
    }
    renderPool();
}

function resetFilters() {
    excludedCharacters.clear();
    excludedPerks.clear();
    activeTags.clear();
    saveTags();
    document.getElementById('inputSearch').value = '';
    renderPool();
    showToast("Filtros resetados com sucesso!", "info");
}

/* ==========================================================================
   SALVAR / LIMPAR ACERVO (filtros do Seletor de Conteúdo)
   ========================================================================== */
function reportPoolStatus(message, type) {
    if ($('poolDialog').open) $('poolFeedback').textContent = message;
    else showToast(message, type);
}

function savePoolFilters() {
    try {
        localStorage.setItem(POOL_KEY, JSON.stringify({
            chars: [...excludedCharacters],
            perks: [...excludedPerks]
        }));
        reportPoolStatus(_L('Acervo salvo neste navegador!', 'Pool saved in this browser!', "¡Selección guardada en este navegador!"), 'success');
    } catch (e) {
        reportPoolStatus(_L('Não foi possível salvar o acervo.', 'Could not save the pool.', "No se pudo guardar la selección."), 'error');
    }
}

function loadPoolFilters() {
    try {
        const d = JSON.parse(localStorage.getItem(POOL_KEY) || 'null');
        if (d) {
            excludedCharacters = new Set(d.chars || []);
            excludedPerks = new Set(d.perks || []);
        }
    } catch (e) {}
}

function clearPoolFilters() {
    try { localStorage.removeItem(POOL_KEY); } catch (e) {}
    excludedCharacters.clear();
    excludedPerks.clear();
    $('inputSearch').value = '';
    renderPool();
    reportPoolStatus(_L('Acervo salvo apagado e tudo reativado!', 'Saved pool deleted, everything re-enabled!', "¡Selección eliminada y contenido reactivado!"), 'info');
}
