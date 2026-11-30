// Perk and add-on galleries, and the shared description tooltip.

// ====== Galeria de Perks (aba "Todos os Perks") ======
let perkGalleryRole = 'killer';
let perkGalleryText = '';

function setPerkGalleryRole(role) {
    perkGalleryRole = role;
    renderPerkGallery();
}

function renderPerkGallery() {
    const grid = $('perkGalleryGrid');
    if (!grid) return;

    const all = role => [
        ...(role === 'survivor' ? initialData.survivorPerks : initialData.killerPerks),
        ...customEntries.filter(e => e.category === 'perk' && e.role === role)
    ];
    const killAll = all('killer'), survAll = all('survivor');
    $('pgKillCount').textContent = killAll.length;
    $('pgSurvCount').textContent = survAll.length;

    const kBtn = $('pgRoleKillBtn'), sBtn = $('pgRoleSurvBtn');
    kBtn.classList.toggle('active', perkGalleryRole === 'killer');
    sBtn.classList.toggle('active', perkGalleryRole === 'survivor');

    const searchText = text => norm(String(text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '));
    const q = searchText(perkGalleryText);
    const roleList = perkGalleryRole === 'survivor' ? survAll : killAll;
    const list = roleList
        .filter(p => !q || [p.namePt, p.nameEn, p.nameEs, p.desc, p.descEn, p.descEs]
            .some(text => searchText(text).includes(q)))
        .filter(matchesTags);
    renderTagChips();   // atualiza contagens do menu lateral para o lado da galeria
    $('pgCount').textContent = list.length;

    if (!list.length) {
        grid.innerHTML = `<div class="bd-hint">${_L('Nenhum perk encontrado.', 'No perks found.', "No se encontraron habilidades.")}</div>`;
        return;
    }
    grid.innerHTML = list.map(p => `
        <div class="perk-gallery-item" data-perk="${esc(p.id)}">
            <div class="perk-diamond perk-diamond-lg">
                <div class="perk-diamond-inner">
                    ${imgTag(entryImgs(p), 'w-full h-full object-contain', p.icon || 'fa-shield-halved', 'text-purple-200 text-2xl')}
                </div>
            </div>
            <span class="perk-gallery-name">${esc(nm(p))}</span>
        </div>`).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    const s = $('pgSearch');
    if (s) s.addEventListener('input', e => { perkGalleryText = e.target.value; renderPerkGallery(); });
});

let addonGalleryRole = 'killer';

function renderAddonGallery() {
    const grid = $('addonGalleryGrid');
    const query = norm($('agSearch').value);
    const matches = ({ namePt, nameEn, nameEs, localizedNamePt }) =>
        [namePt, nameEn, nameEs, localizedNamePt].some(name => norm(name).includes(query));
    const survivor = addonGalleryRole === 'survivor';
    for (const [id, active] of [['agKillerBtn', !survivor], ['agSurvivorBtn', survivor]]) {
        const button = $(id);
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    }
    const groups = survivor
        ? Object.entries(itemsData.surv).flatMap(([type, items]) => items.map(item => ({
            label: { namePt: item.nome, nameEn: item.nome_en, nameEs: item.nome_es, rel: item.imagem, icon: ITEM_TYPE_ICON[type] },
            source: item, prefix: 'itens/surv/complementos/'
        })))
        : initialData.killers.map(killer => ({
            label: killer, source: getKillerPower(killer), prefix: 'itens/kill/' + fmt(killer.namePt) + '/'
        }));
    const rows = groups.flatMap(({ label, source, prefix }) => {
        const addons = addonPairs(source || {}).map(pair => addonEntry(pair, prefix));
        const visible = matches(label) ? addons : addons.filter(matches);
        return visible.length ? [{ label, addons: visible }] : [];
    }).sort((a, b) => nm(a.label).localeCompare(nm(b.label), languageCodes[currentLang]));

    $('agStatus').textContent = _L(
        `${rows.length} grupos com resultados`,
        `${rows.length} groups with results`,
        `${rows.length} grupos con resultados`
    );
    if (!rows.length) {
        grid.innerHTML = `<p class="bd-hint">${_L('Nenhum add-on encontrado.', 'No add-ons found.', 'No se encontraron accesorios.')}</p>`;
        return;
    }

    const entries = [];
    grid.innerHTML = rows.map(({ label, addons }) => `
        <section class="addon-gallery-row">
            <div class="addon-gallery-portrait">
                ${imgTag(entryImgs(label), survivor ? 'addon-gallery-portrait-image is-item' : 'addon-gallery-portrait-image', label.icon || 'fa-skull', 'text-3xl')}
                <h3>${esc(nm(label))}</h3>
            </div>
            <div class="addon-gallery-icons">
                ${addons.map(addon => {
                    entries.push(addon);
                    return `<button type="button" class="addon-gallery-button" data-addon-tooltip aria-label="${esc(nm(addon))}">
                        ${imgTag(entryImgs(addon), 'addon-gallery-image', 'fa-puzzle-piece', 'text-lg')}
                    </button>`;
                }).join('')}
            </div>
        </section>`).join('');
    grid.querySelectorAll('[data-addon-tooltip]').forEach((button, index) => {
        button.addonDetails = entries[index];
    });
}

document.addEventListener('DOMContentLoaded', () => {
    $('agSearch').addEventListener('input', renderAddonGallery);
    for (const [button, role] of [['agKillerBtn', 'killer'], ['agSurvivorBtn', 'survivor']]) {
        $(button).addEventListener('click', () => {
            addonGalleryRole = role;
            renderAddonGallery();
        });
    }
});

/* ===== Tooltip de perk (hover) ===== */
(function () {
    const GOOD = ['Celeridade', 'Indetectável', 'Resistência', 'Esquiva', 'Haste', 'Undetectable', 'Endurance'];
    const BAD = ['Exaustão', 'Exposto', 'Quebrado', 'Lentidão', 'Cegueira', 'Hemorragia', 'Ferida Profunda',
        'Incapacitado', 'Dilacerado', 'Alheio', 'Exhausted', 'Exposed', 'Broken', 'Hindered', 'Blindness',
        'Hemorrhage', 'Deep Wound', 'Mangled', 'Oblivious'];
    const kwMap = {};
    GOOD.forEach(k => kwMap[k.toLowerCase()] = 'kw-good');
    BAD.forEach(k => kwMap[k.toLowerCase()] = 'kw-bad');
    const kwRx = new RegExp('(?<![\\p{L}])(' + Object.keys(kwMap).sort((a, b) => b.length - a.length).join('|') + ')(?![\\p{L}])', 'giu');

    function descToHtml(text) {
        const lines = esc(text.replace(/<br\s*\/?>/gi, '\n').replace(/<li\b[^>]*>/gi, '\n- ')
            .replace(/<\/?(?:ul|ol|li|span|b|strong)\b[^>]*>/gi, ''))
            .replace(/&lt;(\/?)i&gt;/gi, '<$1i>')      // libera só <i> e </i>
            .replace(/\{Keyword\.([^}]+)\}/g, '$1')
            .replace(/\{[^}]*\}/g, '<b>?</b>')
            .split('\n');
        let html = '', inList = false;
        lines.forEach(raw => {
            const ln = raw.trim();
            if (!ln) return;
            const li = ln.startsWith('- ');
            const body = (li ? ln.slice(2) : ln).replace(kwRx, m => `<span class="${kwMap[m.toLowerCase()]}">${m}</span>`);
            if (li && !inList) { html += '<ul>'; inList = true; }
            if (!li && inList) { html += '</ul>'; inList = false; }
            html += li ? `<li>${body}</li>` : `<p>${body}</p>`;
        });
        return html + (inList ? '</ul>' : '');
    }

    function findPerk(id) {
        return [...initialData.survivorPerks, ...initialData.killerPerks,
            ...customEntries.filter(e => e.category === 'perk')].find(p => p.id === id);
    }

    const tip = document.createElement('div');
    tip.id = 'perkTip';
    tip.className = 'perk-tip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    let cur = null;
    let dismissTimer;

    function show(el) {
        clearTimeout(dismissTimer);
        if (el.closest('[data-gear-drawing]')) return hide();
        const addon = el.addonDetails;
        const item = el.itemDetails;
        const equipment = addon || item;
        const p = equipment || findPerk(el.dataset.perk);
        if (!p) return hide();
        const pt = currentLang === 'pt';
        const desc = descriptionFor(p);
        if (equipment && !desc) return hide();
        const owner = equipment ? '' : p.ownerId === 'geral' ? (_L('Geral', 'General', "General")) : _L(p.charName, p.charNameEn, p.charNameEs) || '';
        tip.innerHTML = `
            <div class="perk-tip-head">
                <div class="perk-tip-name">${esc(nm(p))}</div>
                <div class="perk-tip-sub"><span>${esc(owner)}</span><span>${item ? _L('Item / Poder', 'Item / Power', 'Objeto / Poder') : addon ? _L('Complemento', 'Add-on', 'Accesorio') : p.ptb ? 'PTB' : currentLang === 'es' ? 'Muy rara' : _L('Muito raro', 'Very rare', "Muy rara")}</span></div>
            </div>
            <div class="perk-tip-body">${desc ? descToHtml(desc) : `<p>${currentLang === 'es' ? 'Sin descripción.' : _L('Sem descrição.', 'No description.', "Sin descripción.")}</p>`}</div>`;
        if (cur && cur !== el) cur.removeAttribute('aria-describedby');
        tip.classList.toggle('is-item-tip', Boolean(item));
        tip.classList.add('show');
        if (equipment) el.setAttribute('aria-describedby', tip.id);
        cur = el;
    }
    function hide() {
        if (cur) cur.removeAttribute('aria-describedby');
        clearTimeout(dismissTimer);
        tip.classList.remove('show', 'is-item-tip');
        cur = null;
    }
    function place(e) {
        const pad = 16, w = tip.offsetWidth, h = tip.offsetHeight;
        let x = e.clientX + pad, y = e.clientY + pad;
        if (x + w > innerWidth - 8) x = e.clientX - w - pad;
        if (y + h > innerHeight - 8) y = innerHeight - h - 8;
        tip.style.left = Math.max(8, x) + 'px';
        tip.style.top = Math.max(8, y) + 'px';
    }

    document.addEventListener('mouseover', e => {
        const el = e.target.closest && e.target.closest('[data-perk], [data-addon-tooltip], [data-item-tooltip]');
        if (!el) return;
        if (el !== cur || !tip.classList.contains('show')) show(el);
        place(e);
    });
    document.addEventListener('mouseout', e => {
        if (!cur || cur.contains(e.relatedTarget) || tip.contains(e.relatedTarget)) return;
        if (cur.itemDetails) dismissTimer = setTimeout(hide, 240);
        else hide();
    });
    document.addEventListener('mousemove', e => {
        if (cur && !cur.isConnected) hide();
        const addon = e.target.closest?.('[data-addon-tooltip]');
        if (addon?.addonDetails && addon !== cur) show(addon);
        if (cur && !cur.itemDetails) place(e);
    });
    tip.addEventListener('mouseenter', () => clearTimeout(dismissTimer));
    tip.addEventListener('mouseleave', e => { if (cur && !cur.contains(e.relatedTarget)) hide(); });
    document.addEventListener('focusin', e => {
        if (!e.target.matches('[data-addon-tooltip], [data-item-tooltip]')) return;
        show(e.target);
        const rect = e.target.getBoundingClientRect();
        place({ clientX: rect.right, clientY: rect.top });
    });
    document.addEventListener('focusout', e => { if (e.target === cur) hide(); });
    document.addEventListener('click', e => {
        const button = e.target.closest?.('[data-addon-tooltip], [data-item-tooltip]');
        if (!button) { if (cur?.itemDetails && !tip.contains(e.target)) hide(); return; }
        show(button);
        const rect = button.getBoundingClientRect();
        place({ clientX: rect.right, clientY: rect.top });
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && cur) hide(); });
    document.addEventListener('scroll', () => {
        if (cur && (!cur.isConnected || (!cur.matches(':hover') && !tip.matches(':hover') && document.activeElement !== cur))) hide();
    }, true);
})();
