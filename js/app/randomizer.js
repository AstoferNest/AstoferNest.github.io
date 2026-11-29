let currentTheme = localStorage.getItem('dbd_theme') || 'dark';
let currentRole = 'survivor'; // 'survivor' or 'killer'
let customEntries = JSON.parse(localStorage.getItem('dbd_custom_entries') || '[]');

let currentRollResult = null;
let isSpinning = false;

// ====== Travas / histórico / acervo salvo ======
let locks = { char: false, perks: [false, false, false, false], item: false };
// ====== Caminhos (se a página ficar fora da raiz do projeto, ajuste BASE, ex.: '../') ======
const BASE = '';
const JSON_DIR = BASE + 'json/';
const IMG_LOCAL = BASE + 'css/img/';
// Fallback caso a imagem não exista localmente (o mesmo host que o streaming-mode.js do zip usa). '' desativa.
const IMG_REMOTE = 'https://astofernest.github.io/css/img/';

// Imagens dos losangos (css/img/perk_purple.png e perk_empty.png) via variáveis CSS
(function () {
    // URLs absolutas: o CSS agora está em css/, então caminhos relativos seriam resolvidos a partir dele
    const layers = f => [IMG_LOCAL + f, IMG_REMOTE ? IMG_REMOTE + f : null].filter(Boolean)
        .map(u => `url("${new URL(u, document.baseURI).href}")`).join(', ');
    document.documentElement.style.setProperty('--perk-purple', layers('perk_purple.png'));
    document.documentElement.style.setProperty('--perk-empty', layers('perk_empty.png'));
    document.documentElement.style.setProperty('--char-bg', layers('personagens/fundo_pdbd.png'));
})();

const GENERAL_NAME = 'perk ensinável geral';
let initialData = { survivors: [], killers: [], survivorPerks: [], killerPerks: [] };
let itemsData = { surv: {}, kill: {} };
const EMPTY_ITEM = { namePt: 'Nenhum', nameEn: 'None', nameEs: 'Ninguno', addons: [], icon: 'fa-toolbox' };
const ITEM_TYPE_ICON = { 'Chaves': 'fa-key', 'Lanternas': 'fa-lightbulb', 'Mapas': 'fa-map', 'Kit Médico': 'fa-kit-medical', 'Caixa de Ferramenta': 'fa-toolbox', 'Frasco de Névoa': 'fa-flask' };

// ====== PTB ======
let ptbIds = new Set();
const isPtb = o => !!o && ptbIds.has(o.id);
const ptbCls = o => isPtb(o) ? ' is-ptb' : '';
const includePtb = () => { const el = $('chkPtb'); return !el || el.checked; };

// Perks usam data-perk em todo lugar, então a aura é gerada por CSS dinâmico (sem mexer em cada template)
function applyPtbStyles() {
    let st = $('ptbDynStyle');
    if (!st) { st = document.createElement('style'); st.id = 'ptbDynStyle'; document.head.appendChild(st); }
    const ids = [...ptbIds].filter(id => /^(surv|kill)_/.test(id));
    st.textContent = ids.map(id => {
        const v = String(id).replace(/["\\]/g, '\\$&');
        return `
[data-perk="${v}"].perk-diamond,
[data-perk="${v}"] .perk-diamond {
  animation: ptbPulse 1.8s ease-in-out infinite;
}
[data-perk="${v}"].perk-diamond::after,
[data-perk="${v}"] .perk-diamond::after {
  content: "!";
  position: absolute;
  top: 2px;
  right: 2px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 35%, #ef4444, #991b1b);
  border: 1.5px solid #fca5a5;
  color: #ffffff;
  font-family: var(--font-ui, sans-serif);
  font-size: 13px;
  font-weight: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 10px rgba(220, 38, 38, 0.85), 0 2px 4px rgba(0, 0, 0, 0.6);
  z-index: 5;
  pointer-events: none;
}`;
    }).join('\n');
    const chk = $('chkPtb');
    if (chk && chk.closest('label')) chk.closest('label').style.display = ptbIds.size ? '' : 'none';
}

// Sugestões de tipos de build (o curador também pode digitar um tipo novo)
const DEFAULT_BUILD_TYPES = ['Furtivo', 'Gen rush', 'Perseguição', 'Informação', 'Cura', 'Controle de mapa', 'Meta', 'Meme / Troll'];

// ====== Formato dos nomes de arquivo (igual ao app.js / streaming-mode.js do zip) ======
// itens, addons, poderes e pasta do killer
const fmt = s => s.toString().toLowerCase().normalize('NFD').replace(/ /g, '').replace(/'/g, '').replace(/-/g, '').replace(/:/g, '').replace(/\p{Diacritic}/gu, '');
// ícones de perk: iconperks-<slug>.png
const perkSlug = s => s.toString().toLowerCase().normalize('NFD').replace(/ /g, '').replace(/'/g, '').replace(/-/g, '').replace(/&/g, 'and').replace(/!/g, '').replace(/:/g, '').replace(/\p{Diacritic}/gu, '');
// retrato do personagem: minúsculas, espaços -> hífen (mantém acentos)
const charPhotoSlug = s => s.toLowerCase().replace(/\s+/g, '-');
const cleanChar = c => c.replace(/Perk ensinável de /gi, '').trim();
const cleanCharEn = c => (c || '').replace(/Teachable perk (of|from) /gi, '').trim();
const { pick, shuffle } = RouletteRules;

// helpers novos
const $ = id => document.getElementById(id);
const esc = s => (s == null ? '' : String(s)).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => (s || '').toString().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();
const nm = o => currentLang === 'pt' ? (o.localizedNamePt || o.namePt) : (currentLang === 'es' ? o.nameEs : o.nameEn) || o.nameEn || o.namePt;
const descriptionFor = o => currentLang === 'pt' ? o.desc : (currentLang === 'es' ? o.descEs : o.descEn) || o.descEn || o.desc;
const slugId = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'build';

// rel = caminho relativo a css/img/ ; devolve [local, remoto]
const imgPaths = rel => IMG_REMOTE ? [encodeURI(IMG_LOCAL + rel), encodeURI(IMG_REMOTE + rel)] : [encodeURI(IMG_LOCAL + rel)];
const entryImgs = e => e.image ? [e.image] : (e.rel ? imgPaths(e.rel) : []);

function buildCharacters(perks, role) {
    const own = {};
    perks.forEach(p => {
        const n = cleanChar(p.character);
        if (n.toLowerCase() === GENERAL_NAME) return;
        (own[n] = own[n] || []).push(p);
    });
    // nome em inglês (opcional): campo "character_en" em qualquer perk do personagem
    const enName = n => {
        const hit = own[n].find(p => cleanCharEn(p.character_en));
        return hit ? cleanCharEn(hit.character_en) : n;
    };
    return Object.keys(own).sort((a, b) => a.localeCompare(b)).map(n => ({
        id: own[n][0].character_id || fmt(n), namePt: n, nameEn: enName(n), nameEs: own[n].find(p => p.character_es)?.character_es || n,
        rel: own[n][0].character_imagem || 'personagens/' + charPhotoSlug(n) + '.png',
        icon: role === 'survivor' ? 'fa-user' : 'fa-skull',
        // PTB se algum perk marcar character_ptb, ou se TODOS os perks dele forem PTB
        ptb: own[n].some(p => p.character_ptb === true) || own[n].every(p => p.ptb === true)
    }));
}

function buildPerks(perks, role) {
    const type = role === 'survivor' ? 'surv' : 'kill';
    const seen = new Set();
    return [...perks].sort((a, b) => a.perk_name.localeCompare(b.perk_name)).map(p => {
        const c = cleanChar(p.character);
        let id = p.id || type + '_' + perkSlug(p.perk_name);
        while (seen.has(id)) id += '_';
        seen.add(id);
        return {
            id, ownerId: p.character_id || (c.toLowerCase() === GENERAL_NAME ? 'geral' : fmt(c)),
            namePt: p.perk_name,
            nameEn: p.perk_name_en || p.perk_name,
            charName: c,
            charNameEn: cleanCharEn(p.character_en) || c,
            charNameEs: p.character_es || c,
            desc: p.descricao || '',
            descEn: p.descricao_en || '',
            nameEs: p.perk_name_es,
            descEs: p.descricao_es,
            ptb: p.ptb === true,     
            classe: p.classe_rpg || '',
            tags: Array.isArray(p.tags) ? p.tags : null,   // opcional: sobrescreve a detecção automática de tags
            rel: p.imagem || type + '/iconperks-' + perkSlug(p.perk_name) + '.png',
            icon: role === 'survivor' ? 'fa-shield-halved' : 'fa-skull'
        };
    });
}

async function loadData() {
    const get = n => fetch(JSON_DIR + n + '.json').then(r => { if (!r.ok) throw new Error(n + ' (' + r.status + ')'); return r.json(); });
    const [sp, kp, is, ik, dc] = await Promise.all([get('survivor-perks'), get('killer-perks'), get('itens-surv'), get('itens-kill'), get('desafios-diarios')]);
    initialData.survivors = buildCharacters(sp.perks, 'survivor');
    initialData.killers = buildCharacters(kp.perks, 'killer');
    initialData.survivorPerks = buildPerks(sp.perks, 'survivor');
    initialData.killerPerks = buildPerks(kp.perks, 'killer');
    itemsData.surv = is;
    itemsData.kill = {};
    Object.keys(ik).forEach(k => { itemsData.kill[k.toLowerCase().trim()] = ik[k]; });
    DAILY_CHALLENGES_100 = Array.isArray(dc) ? dc : [];   // <-- novo
    ptbIds = new Set([...initialData.survivors, ...initialData.killers,
        ...initialData.survivorPerks, ...initialData.killerPerks]
        .filter(x => x.ptb).map(x => x.id));
    applyPtbStyles();
}

// Builds Destaque: arquivo opcional no servidor. Se não existir, a lista fica vazia.
const ITEM_TYPE_ES = { Chaves: 'Llaves', Lanternas: 'Linternas', Mapas: 'Mapas', 'Kit Médico': 'Botiquines', 'Caixa de Ferramenta': 'Cajas de herramientas', 'Frasco de Névoa': 'Viales de niebla' };
const ITEM_TYPE_EN = {
    'Chaves': 'Keys', 'Lanternas': 'Flashlights', 'Mapas': 'Maps',
    'Kit Médico': 'Med-Kits', 'Caixa de Ferramenta': 'Toolboxes', 'Frasco de Névoa': 'Fog Vials'
};
const itemLabel = it => _L(it.nome, it.nome_en || it.nome, it.nome_es || it.nome_en || it.nome);
const { addonPairs, killerItemKey } = RouletteData;

function addonEntry(pair, prefix) {
    const texts = pair.translations;
    return {
        id: pair.id, legacySlug: pair.legacySlug, namePt: pair.pt, localizedNamePt: texts?.['pt-BR']?.nome, nameEn: texts?.en?.nome || pair.en,
        nameEs: texts?.es?.nome || pair.es,
        desc: texts?.['pt-BR']?.descricao,
        descEn: texts?.en?.descricao,
        descEs: texts?.es?.descricao,
        rel: pair.rel || prefix + fmt(pair.pt) + '.png'
    };
}

function addonDetailsFor(addon, character, item, role) {
    if (!addon || addon.descEs) return addon;
    const source = role === 'survivor'
        ? (findSurvItem(item?.id)?.found || findSurvItem(item?.namePt)?.found)
        : getKillerPower(character);
    const pair = addonPairs(source || {}).find(a =>
        (addon.id && a.id === addon.id) || norm(a.pt) === norm(addon.namePt));
    return pair ? { ...addon, ...addonEntry(pair, ''), rel: pair.rel || addon.rel } : addon;
}

function bindAddonDetails(element, addon) {
    element.addonDetails = addon;
    const hasDescription = Boolean(addon && descriptionFor(addon));
    element.tabIndex = hasDescription ? 0 : -1;
    if (hasDescription) element.setAttribute('aria-label', nm(addon));
    else element.removeAttribute('aria-label');
}

function itemDetailsFor(item, role, character) {
    if (!item || item === EMPTY_ITEM || item.namePt === EMPTY_ITEM.namePt) return null;
    const source = role === 'killer' ? getKillerPower(character)
        : (findSurvItem(item.id)?.found || findSurvItem(item.namePt)?.found);
    const texts = source?.descricoes;
    return texts ? { ...item, desc: texts['pt-BR'], descEn: texts.en, descEs: texts.es } : null;
}

function bindItemDetails(element, item, role, character) {
    element.itemDetails = itemDetailsFor(item, role, character);
    element.tabIndex = element.itemDetails ? 0 : -1;
    if (element.itemDetails) element.setAttribute('aria-label', nm(item));
    else element.removeAttribute('aria-label');
}

// Sobrevivente: item aleatório + 2 addons. Killer: poder do personagem sorteado + 2 addons dele.
function rollItem(role, character) {
    const key = killerItemKey(itemsData.kill, character?.id, character?.namePt);
    const draw = RouletteRules.drawItem(role, key, itemsData.surv, itemsData.kill);
    if (!draw) return null;
    const { item, type, addonIndices } = draw;
    const survivor = role === 'survivor';
    const pairs = addonPairs(item);
    const prefix = survivor ? 'itens/surv/complementos/' : 'itens/kill/' + fmt(character.namePt) + '/';
    return {
        id: item.id, legacySlug: item.slug_legado, namePt: item.nome,
        nameEn: item.nome_en || item.nome,
        nameEs: item.nome_es,
        rel: item.imagem || (survivor ? 'itens/surv/' : 'itens/kill/poderes/') + fmt(item.nome) + '.png',
        icon: survivor ? ITEM_TYPE_ICON[type] || 'fa-toolbox' : 'fa-skull',
        addons: addonIndices.map(i => addonEntry(pairs[i], prefix))
    };
}

// Troca de imagem com cadeia de fallback: local -> remoto -> ícone FontAwesome
function imgTag(cands, cls, fa, faCls) {
    if (!cands.length) return `<i class="fa-solid ${fa} ${faCls}"></i>`;
    return `<img src="${cands[0]}" data-srcs="${cands.join('|')}" data-idx="0" data-fa="${fa}" data-fa-cls="${faCls}" loading="lazy" class="${cls}"><i class="fa-solid ${fa} ${faCls} hidden"></i>`;
}
function setImg(imgEl, cands, fa, faCls) {
    const icon = imgEl.parentElement.querySelector('i');
    if (!cands.length) {
        delete imgEl.dataset.srcs;
        imgEl.classList.add('hidden');
        if (icon) icon.className = `fa-solid ${fa} ${faCls}`;
        return;
    }
    const sources = cands.join('|');
    if (imgEl.dataset.srcs === sources && !imgEl.classList.contains('hidden')) return;
    imgEl.dataset.srcs = sources; imgEl.dataset.idx = '0'; imgEl.dataset.fa = fa; imgEl.dataset.faCls = faCls;
    imgEl.classList.remove('hidden');
    if (icon) icon.classList.add('hidden');
    imgEl.src = cands[0];
}
// Keep the displayed icon until its replacement is decoded.
const gearImageCache = new Map();
const gearImageRequests = new WeakMap();

function setGearImage(img, entry, fallback, size, drawing) {
    const sources = entry ? entryImgs(entry) : [];
    const key = sources.join('|');
    const prior = gearImageRequests.get(img);
    if (prior?.key === key && prior.drawing === drawing) return;
    const request = { key, drawing };
    gearImageRequests.set(img, request);
    if (!key) {
        if (!drawing) setImg(img, [], fallback, size);
        return;
    }
    if (img.dataset.srcs === key && img.complete && img.naturalWidth) return;
    if (!gearImageCache.has(key)) {
        const decode = async () => {
            for (const url of sources) {
                const probe = new Image();
                probe.src = url;
                try {
                    await probe.decode();
                    return url;
                } catch { /* try the next image URL */ }
            }
            gearImageCache.delete(key);
            return null;
        };
        if (gearImageCache.size >= 180) gearImageCache.delete(gearImageCache.keys().next().value);
        gearImageCache.set(key, decode());
    }
    gearImageCache.get(key).then(url => {
        if (gearImageRequests.get(img) !== request || !img.isConnected) return;
        if (url) setImg(img, [url, ...sources.filter(src => src !== url)], fallback, size);
        else if (!drawing) setImg(img, [], fallback, size);
    });
}

function renderGearImages(itemBox, item, itemImg, addonImgs, drawing) {
    itemBox.classList.toggle('is-item-drawing', drawing);
    itemBox.closest('.dbd-items-zone, .sq-gear-zone')?.toggleAttribute('data-gear-drawing', drawing);
    setGearImage(itemImg, item, item?.icon || 'fa-toolbox', 'text-4xl text-dbd-cyan', drawing);
    addonImgs.forEach((img, i) => setGearImage(img, item?.addons?.[i], 'fa-puzzle-piece', 'text-xl text-neutral-400', drawing));
}

document.addEventListener('error', e => {
    const el = e.target;
    if (!(el instanceof HTMLImageElement) || !el.dataset.srcs) return;
    const list = el.dataset.srcs.split('|');
    const n = parseInt(el.dataset.idx, 10) + 1;
    if (n < list.length) { el.dataset.idx = n; el.src = list[n]; }
    else handleImageError(el, el.dataset.fa);
}, true);


document.addEventListener('DOMContentLoaded', async () => {
    applyTheme();
    document.documentElement.lang = languageCodes[currentLang];
    updateLanguageUI();
    applyA11yLabels();
    initA11y();
    initKeyboardShortcuts();
    renderSavedBuilds();
    bindFeaturedEvents();
    renderFeaturedDrafts();
    renderFeatured();
    loadPoolFilters();
    bindHistoryEvents();
    initSquadMode();
    renderHistory();
    updateLockUI();
    syncTabA11y();
    updateObsLinks();
    initThumbmakerEvents(); 
    syncThumbTextControls(); 
    applyPresetLikeRef();
    try {
        await loadData();
        populateThumbSelectors();
        renderDailyTab();
        if (currentTab === 'addons') renderAddonGallery();
        renderPool();
        populateBuilder();
        renderPerkGallery();
    } catch (e) {
        console.error(e);
        document.getElementById('characterPoolContainer').innerHTML =
            '<div class="col-span-full text-xs text-red-400 p-4">Não foi possível carregar os arquivos em <code>' + JSON_DIR + '</code> (' + e.message + '). Abra o site por um servidor (http://), não clicando direto no arquivo, e confira se a pasta json/ está ao lado deste HTML.</div>';
        showToast('Falha ao carregar os JSON.', 'error');
    }
    await loadFeatured();
    renderFeatured();
});

function handleImageError(imgEl, fallbackFaIcon) {
    imgEl.classList.add('hidden');
    const parent = imgEl.parentElement;
    let iconEl = parent.querySelector('i');
    if (!iconEl) {
        iconEl = document.createElement('i');
        parent.appendChild(iconEl);
    }
    iconEl.className = `fa-solid ${fallbackFaIcon || 'fa-image'} ${imgEl.dataset.faCls || 'text-2xl text-dbd-cyan'}`;
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `px-4 py-3 rounded-lg shadow-xl text-xs font-bold text-white flex items-center gap-2 pointer-events-auto border transform transition-all duration-300 translate-y-2 opacity-0 ${
        type === 'success' ? 'bg-emerald-900 border-emerald-500' :
        type === 'error' ? 'bg-red-950 border-dbd-red' : 'bg-neutral-900 border-neutral-700'
    }`;
    toast.innerHTML = `<i class="fa-solid ${type === 'success' ? 'fa-circle-check text-emerald-400' : type === 'error' ? 'fa-circle-exclamation text-dbd-red' : 'fa-circle-info text-dbd-cyan'}"></i> <span>${esc(message)}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
    }, 10);

    setTimeout(() => {
        toast.classList.add('opacity-0', 'translate-y-2');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function toggleTheme() {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('dbd_theme', currentTheme);
    applyTheme();
}

function applyTheme() {
    const icon = document.getElementById('themeIcon');
    if (currentTheme === 'light') {
        document.documentElement.classList.remove('dark');
        icon.className = 'fa-solid fa-sun text-sm text-yellow-500';
    } else {
        document.documentElement.classList.add('dark');
        icon.className = 'fa-solid fa-moon text-sm text-yellow-400';
    }
}


const TABS = ['main', 'daily', 'squad', 'featured', 'builder', 'perks', 'addons', 'saved', 'thumb'];
const TAB_BTN_OFF = "dbd-tab";
const TAB_BTN_ON = "dbd-tab is-active";

function switchTab(tab) {
    const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
    TABS.forEach(t => {
        const pane = document.getElementById('tab' + cap(t));
        const btn = document.getElementById('tab' + cap(t) + 'Btn');
        if (pane) pane.classList.add('hidden');
        if (btn) btn.className = TAB_BTN_OFF;
    });

    const activeTab = document.getElementById('tab' + cap(tab));
    const activeBtn = document.getElementById('tab' + cap(tab) + 'Btn');

    if (activeTab && activeBtn) {
        activeTab.classList.remove('hidden');
        activeBtn.className = TAB_BTN_ON;
    }
    currentTab = tab;
    if (tab === 'addons') renderAddonGallery();
    updateTagDrawerForTab();
    updateNavGroups();
    syncTabA11y();
}

function updateNavGroups() {
    document.querySelectorAll('.dbd-nav-group').forEach(group => {
        const selected = !!group.querySelector('.dbd-tab.is-active');
        const summary = group.querySelector('summary');
        summary.classList.toggle('is-active', selected);
        if (group.open && group.contains(document.activeElement)) summary.focus();
        group.open = false;
    });
}

document.addEventListener('DOMContentLoaded', () => {
    const nav = $('mainNav');
    const submenus = [...nav.querySelectorAll('.dbd-nav-group')];
    for (const group of submenus) group.addEventListener('toggle', () => {
        if (group.open) submenus.filter(other => other !== group).forEach(other => { other.open = false; });
    });
    document.addEventListener('click', event => {
        for (const group of submenus) if (!group.contains(event.target)) group.open = false;
    });
    nav.addEventListener('keydown', event => {
        const group = event.target.closest('.dbd-nav-group[open]');
        if (event.key === 'Escape' && group) {
            group.open = false;
            group.querySelector('summary').focus();
            event.preventDefault();
        }
    });
    $('characterPoolContainer').addEventListener('click', event => {
        const entry = event.target.closest('[data-pool-entry]');
        if (entry) togglePoolEntry(entry.dataset.poolEntry);
    });
    $('poolDialog').addEventListener('close', () => { poolRole = null; });
    $('poolDialog').querySelector('[role="tablist"]').addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        setPoolSection(event.key === 'Home' ? 'characters' : event.key === 'End' ? 'perks'
            : poolSection === 'characters' ? 'perks' : 'characters');
    });
});

function resetResultDisplay() {
    const defaultIcons = ['fa-shield-halved', 'fa-bolt', 'fa-heart-pulse', 'fa-eye'];

    $('displayCharName').innerText = '--';
    $('displayCharRole').innerText = currentRole.toUpperCase();
    setImg($('displayCharImg'), [], 'fa-user-ninja', 'text-8xl text-neutral-600');
    $('displayCharFrame').classList.remove('is-ptb', 'spinning-reel');

    [0, 1, 2, 3].forEach(i => {
        $(`perkName${i}`).innerText = `Slot ${i + 1}`;
        setImg($(`perkImg${i}`), [], defaultIcons[i], 'text-4xl text-purple-300');
        const diamond = $(`perkInner${i}`).parentElement;
        diamond.classList.add('is-empty');
        diamond.removeAttribute('data-perk');
    });

    renderGearImages($('displayItemBox'), null, $('displayItemImg'), [$('displayAddonImg1'), $('displayAddonImg2')], false);
    bindItemDetails($('displayItemBox'), null);
    $('displayItemName').innerText = _L('Nenhum', 'None', "Ninguno");
    setImg($('displayItemImg'), [], 'fa-toolbox', 'text-3xl');

    [1, 2].forEach(n => {
        $(`displayAddonName${n}`).innerText = `${_L('Complemento', 'Add-on', 'Accesorio')} ${n}`;
        bindAddonDetails($(`displayAddon${n}`), null);
        $(`displayAddon${n}`).title = `${_L('Complemento', 'Add-on', 'Accesorio')} ${n}`;
        setImg($(`displayAddonImg${n}`), [], 'fa-puzzle-piece', 'text-lg');
    });
}

function setRole(role) {
    currentRole = role;
    resetLocks();
    const survBtn = document.getElementById('roleSurvBtn');
    const killBtn = document.getElementById('roleKillBtn');

    if (role === 'survivor') {
        survBtn.className = "dbd-seg-btn is-surv is-active";
        killBtn.className = "dbd-seg-btn is-kill";
    } else {
        killBtn.className = "dbd-seg-btn is-kill is-active";
        survBtn.className = "dbd-seg-btn is-surv";
    }

    // Se trocou de lado manualmente, volta o palco para o estado vazio inicial
    if (!currentRollResult || currentRollResult.role !== role) {
        currentRollResult = null;
        resetResultDisplay();
    }

    renderPool();
    populateThumbSelectors();
}

function getActiveCharacters(role = currentRole) {
    const baseList = role === 'survivor' ? initialData.survivors : initialData.killers;
    const customList = customEntries.filter(e => e.category === 'character' && e.role === role);
    return [...baseList, ...customList];
}

function getActivePerks(role = currentRole) {
    const baseList = role === 'survivor' ? initialData.survivorPerks : initialData.killerPerks;
    const customList = customEntries.filter(e => e.category === 'perk' && e.role === role);
    return [...baseList, ...customList];
}

function playBeepSound(freq = 440) {
    if (!document.getElementById('chkSound').checked) return;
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

(function injectPerkSpinCss() {
    if (document.getElementById('perkSpin3dStyle')) return;
    const st = document.createElement('style');
    st.id = 'perkSpin3dStyle';
    st.textContent = `
        @keyframes perkSpin3D {
            0%   { transform: perspective(700px) rotateY(0deg) scale(1); }
            50%  { transform: perspective(700px) rotateY(180deg) scale(1.06); }
            100% { transform: perspective(700px) rotateY(360deg) scale(1); }
        }
        @keyframes revealPerkFromEmpty {
            0%   { transform: perspective(700px) rotateY(180deg) scale(0.94); }
            65%  { transform: perspective(700px) rotateY(-12deg) scale(1.06); }
            100% { transform: perspective(700px) rotateY(0deg) scale(1); }
        }
        .perk-diamond.is-perk-spinning {
            animation: perkSpin3D 0.28s linear infinite;
        }
        .perk-diamond.is-empty-flipping {
            animation: perkSpin3D 0.34s linear infinite;
        }
        .perk-diamond.is-empty-flipping .perk-diamond-inner {
            transform: scaleX(-1);
        }
        .perk-diamond.is-perk-revealing {
            animation: revealPerkFromEmpty 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
    `;
    document.head.appendChild(st);
})();

function spinRoulette() {
    if (isSpinning) return;

    const chkChar = document.getElementById('chkCharacter').checked;
    const chkPerks = document.getElementById('chkPerks').checked;
    const chkItems = document.getElementById('chkItems').checked;

    if (!chkChar && !chkPerks && !chkItems) {
        showToast("Marque ao menos um elemento da roleta!", "error");
        return;
    }

    // O que não for sorteado (desmarcado ou travado) é mantido do resultado atual (se for do mesmo lado)
    const prev = (currentRollResult && currentRollResult.role === currentRole) ? currentRollResult : null;
    if (!prev) resetLocks();

     const availableChars = RouletteRules.eligible(getActiveCharacters(), excludedCharacters, includePtb(), isPtb);
    // Roleta temática: só entram perks que tenham as tags marcadas
     const availablePerks = RouletteRules.eligible(getActivePerks(), excludedPerks, includePtb(), isPtb, matchesTags);

    const rollChar = chkChar && !locks.char;
    const rollSlots = [0, 1, 2, 3].map(i => chkPerks && !locks.perks[i]);
    // Killer: o poder pertence ao personagem, então muda junto com ele
    const rollItemFlag = (chkItems && !locks.item) || (currentRole === 'killer' && rollChar);

    if (!rollChar && !rollSlots.some(Boolean) && !rollItemFlag) {
        showToast("Tudo está travado ou desmarcado!", "error");
        return;
    }

    // Personagem
    let fixedChar = null;
    if (rollChar) {
        if (!availableChars.length) { showToast("Selecione ao menos 1 personagem ativo no acervo!", "error"); return; }
    } else {
        fixedChar = prev ? prev.character : null;
        if (!fixedChar) {
            if (!availableChars.length) { showToast("Selecione ao menos 1 personagem ativo no acervo!", "error"); return; }
            fixedChar = pick(availableChars);
        }
    }

    // Perks: slots fixos mantêm o anterior; slots sem anterior são preenchidos uma vez só
    const perkPlan = RouletteRules.planPerks(availablePerks, prev?.perks, rollSlots);
    if (!perkPlan) {
        showToast(activeTags.size
            ? (_L('Poucos perks com essas tags. Remova alguma tag ou ative mais perks no acervo.', 'Not enough perks with these tags. Remove a tag or enable more perks in the pool.', "Hay pocas habilidades con esas etiquetas. Quita alguna etiqueta o activa más habilidades."))
            : "Selecione mais perks ativos no acervo!", "error");
        return;
    }
    const { fixed: fixedPerks, rollingSlots: rollIdx, rollPool, final: finalPerks } = perkPlan;

    const keepItem = !rollItemFlag && prev ? prev.item : null;
    const parts = { char: rollChar, perks: rollSlots, items: rollItemFlag };

    isSpinning = true;
    const spinBtn = document.getElementById('btnSpin');
    spinBtn.disabled = true;
    spinBtn.classList.add('opacity-50', 'cursor-not-allowed');
    
    let steps = 22;
    let speed = 50;
    const cycleOrder = shuffle(rollPool);
    function step() {
        const isLastThree = steps <= 3;
        const turn = 22 - steps;
        playBeepSound(isLastThree ? 540 + (3 - steps) * 55 : 300 + turn * 15);

        const character = rollChar ? pick(availableChars) : fixedChar;
        const perks = [0, 1, 2, 3].map(i => {
            if (!rollSlots[i]) return fixedPerks[i];
            if (!isLastThree && cycleOrder.length) {
                return cycleOrder[(turn + i) % cycleOrder.length];
            }
            return finalPerks[i];
        });
        const item = keepItem ? keepItem : (rollItem(currentRole, character) || EMPTY_ITEM);

        currentRollResult = {
            role: currentRole,
            character,
            perks,
            item,
            date: new Date().toLocaleDateString()
        };

        renderResultDisplay(currentRollResult, true, {
            ...parts,
            finale: isLastThree,
            revealedSlots: new Set()
        });

        steps--;
        if (steps > 0) {
            speed += isLastThree ? 30 : 14;
            setTimeout(step, speed);
        } else {
            const revealQueue = [...rollIdx];
            const revealedSlots = new Set();

            function revealNext(k) {
                if (k >= revealQueue.length) {
                    isSpinning = false;
                    spinBtn.disabled = false;
                    spinBtn.classList.remove('opacity-50', 'cursor-not-allowed');
                    renderResultDisplay(currentRollResult, false, {
                        ...parts,
                        finale: false,
                        revealedSlots: new Set(rollIdx)
                    });
                    addToHistory(currentRollResult);
                    announceBuild(currentRollResult);
                    playBeepSound(880);
                    showToast("Novo Loadout gerado!", "success");
                    return;
                }

                const slot = revealQueue[k];
                revealedSlots.add(slot);
                playBeepSound(640 + k * 65);

                renderResultDisplay(currentRollResult, true, {
                    ...parts,
                    finale: true,
                    revealedSlots,
                    justRevealed: slot
                });

                // Tempo entre cada perk revelar na cascata (ex.: 350ms)
                setTimeout(() => revealNext(k + 1), 350);
            }

            revealNext(0);
        }
    }

    step();
}

function renderResultDisplay(result, isSpinningAnim = false, parts = { char: true, perks: true, items: true }) {
    const charName = nm(result.character);
    document.getElementById('displayCharName').innerText = charName;
    document.getElementById('displayCharRole').innerText = result.role.toUpperCase();

    setImg(document.getElementById('displayCharImg'), entryImgs(result.character), result.character.icon || 'fa-user-ninja', 'text-8xl text-neutral-600');
    document.getElementById('displayCharIcon').classList.toggle('hidden', entryImgs(result.character).length > 0);
    document.getElementById('displayCharFrame').classList.toggle('spinning-reel', isSpinningAnim && parts.char);
    document.getElementById('displayCharFrame').classList.toggle('is-ptb', isPtb(result.character));

    result.perks.forEach((perk, i) => {
        const slotRolled = Array.isArray(parts.perks) ? parts.perks[i] : !!parts.perks;
        const isAlreadyRevealed = parts.revealedSlots instanceof Set && parts.revealedSlots.has(i);
        const shouldRevealNow = parts.justRevealed === i;
        const isSlotSpinning = isSpinningAnim && slotRolled && !isAlreadyRevealed;
        const showEmptySpin = isSlotSpinning && !!parts.finale;
        const shouldReveal = shouldRevealNow || (!isSpinningAnim && slotRolled);

        const nameEl = document.getElementById(`perkName${i}`);
        const imgEl = document.getElementById(`perkImg${i}`);
        const iconEl = document.getElementById(`perkIcon${i}`);
        const innerEl = document.getElementById(`perkInner${i}`);
        const diamond = innerEl.parentElement;

        diamond.classList.remove('is-empty', 'is-perk-spinning', 'is-empty-flipping', 'is-perk-revealing');
        innerEl.classList.remove('spinning-reel');

        if (showEmptySpin) {
            nameEl.innerText = '???';
            setImg(imgEl, [], perk.icon || 'fa-shield-halved', 'text-4xl text-purple-200');
            iconEl.classList.add('hidden');
            diamond.classList.add('is-empty', 'is-empty-flipping');
            diamond.removeAttribute('data-perk');
            return;
        }

        nameEl.innerText = nm(perk);
        const cands = entryImgs(perk);
        setImg(imgEl, cands, perk.icon || 'fa-shield-halved', 'text-4xl text-purple-200');
        iconEl.classList.toggle('hidden', cands.length > 0);
        diamond.classList.toggle('is-perk-spinning', isSlotSpinning && !parts.finale);
        diamond.dataset.perk = perk.id;

        if (shouldReveal) {
            void diamond.offsetWidth;
            diamond.classList.add('is-perk-revealing');
            setTimeout(() => diamond.classList.remove('is-perk-revealing'), 450);
        }
    });

    const itemBox = $('displayItemBox');
    const item = result.item || EMPTY_ITEM;
    if (!isSpinningAnim || parts.items) {
        renderGearImages(itemBox, item, $('displayItemImg'), [$('displayAddonImg1'), $('displayAddonImg2')], Boolean(isSpinningAnim));
    }
    if (isSpinningAnim) return;
    bindItemDetails(itemBox, item, result.role, result.character);
    document.getElementById('displayItemName').innerText = nm(item);
    [1, 2].forEach(n => {
        const addon = addonDetailsFor((item.addons || [])[n - 1], result.character, item, result.role);
        const box = document.getElementById(`displayAddon${n}`);
        const nameEl = document.getElementById(`displayAddonName${n}`);
        if (nameEl) nameEl.innerText = addon ? (nm(addon)) : `${_L('Complemento', 'Add-on', 'Accesorio')} ${n}`;
        bindAddonDetails(box, addon);
        if (addon) {
            box.title = descriptionFor(addon) ? '' : nm(addon);
        } else {
            box.title = `${_L('Complemento', 'Add-on', 'Accesorio')} ${n}`;
        }
    });
}

/* ==========================================================================
   TRAVAR SLOTS
   ========================================================================== */
function resetLocks() {
    locks = { char: false, perks: [false, false, false, false], item: false };
    updateLockUI();
}

function toggleLock(kind, idx) {
    if (!currentRollResult || currentRollResult.role !== currentRole) {
        showToast(_L('Gire a roleta antes de travar!', 'Spin the roulette before locking!', "¡Gira la ruleta antes de bloquear!"), 'error');
        return;
    }
    if (kind === 'char') locks.char = !locks.char;
    else if (kind === 'perk') locks.perks[idx] = !locks.perks[idx];
    else locks.item = !locks.item;
    updateLockUI();
}

function setLockBtn(id, on) {
    const b = $(id);
    if (!b) return;
    b.classList.toggle('locked', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    const ic = b.querySelector('i');
    if (ic) ic.className = 'fa-solid ' + (on ? 'fa-lock' : 'fa-lock-open');
    const t = on ? (_L('Destravar', 'Unlock', "Desbloquear")) : (_L('Travar', 'Lock', "Bloquear"));
    b.title = t;
    b.setAttribute('aria-label', t);
}

function updateLockUI() {
    setLockBtn('lockChar', locks.char);
    $('displayCharFrame') && $('displayCharFrame').classList.toggle('bd-char-locked', locks.char);
    [0, 1, 2, 3].forEach(i => {
        setLockBtn('lockPerk' + i, locks.perks[i]);
        const box = $('perkBox' + i);
        if (box) box.classList.toggle('bd-slot-locked', locks.perks[i]);
    });
    setLockBtn('lockItem', locks.item);
    const li = $('lockItem');
    if (li) li.style.display = currentRole === 'killer' ? 'none' : '';
    updateRerollUI();
}


/* ==========================================================================
   LINKS DO OVERLAY PARA OBS
   ========================================================================== */
function obsUrl(role) {
    const q = new URLSearchParams();
    q.set('lang', currentLang);
    q.set('role', role);
    if (!$('obsSpin').checked) q.set('spin', '0');
    if (!$('obsNames').checked) q.set('names', '0');
    const scale = $('obsScale').value;
    if (scale && scale !== '1') q.set('scale', scale);
    if ($('obsLayout').value === 'v') q.set('layout', 'v');
    const auto = parseInt($('obsAuto').value, 10);
    if (auto > 0) q.set('auto', auto);
    return new URL('overlay.html', location.href).href.split('#')[0] + '?' + q.toString();
}

function updateObsLinks() {
    if (!$('obsLinkSurv')) return;
    const s = obsUrl('survivor'), k = obsUrl('killer');
    $('obsLinkSurv').value = s;
    $('obsLinkKill').value = k;
    $('obsOpenSurv').href = s;
    $('obsOpenKill').href = k;
}

async function copyObsLink(which) {
    const text = $(which === 'surv' ? 'obsLinkSurv' : 'obsLinkKill').value;
    try {
        await navigator.clipboard.writeText(text);
    } catch (e) {
        const t = document.createElement('textarea');
        t.value = text;
        document.body.appendChild(t);
        t.select();
        document.execCommand('copy');
        t.remove();
    }
    showToast(_L('Link do overlay copiado!', 'Overlay link copied!', "¡Enlace del overlay copiado!"), 'success');
}


/* ==========================================================================
   TAGS DE PERKS + ROLETA TEMÁTICA
   As tags vêm do campo "tags" de cada perk no JSON (qualquer tag nova que você
   escrever lá aparece sozinha nos filtros). Perks sem "tags" usam detecção
   automática pelo texto como reserva.
   ========================================================================== */
const TAG_META = {
    'aura':               { pt: 'Aura',               en: 'Aura',            icon: 'fa-eye' },
    'cura':               { pt: 'Cura',               en: 'Healing',         icon: 'fa-kit-medical' },
    'exposto':            { pt: 'Exposto',            en: 'Exposed',         icon: 'fa-bullseye' },
    'furtividade':        { pt: 'Furtividade',        en: 'Stealth',         icon: 'fa-user-secret' },
    'indetectavel':       { pt: 'Indetectável',       en: 'Undetectable',    icon: 'fa-ghost' },
    'celeridade':         { pt: 'Celeridade',         en: 'Haste',           icon: 'fa-gauge-high' },
    'velocidade':         { pt: 'Velocidade',         en: 'Speed',           icon: 'fa-person-running' },
    'raio de terror':     { pt: 'Raio de Terror',     en: 'Terror Radius',   icon: 'fa-circle-dot' },
    'janela':             { pt: 'Janela',             en: 'Window',          icon: 'fa-window-maximize' },
    'barricada':          { pt: 'Barricada',          en: 'Pallet',          icon: 'fa-road-barrier' },
    'gancho':             { pt: 'Gancho',             en: 'Hook',            icon: 'fa-skull-crossbones' },
    'gancho do tormento': { pt: 'Gancho do Tormento', en: 'Scourge Hook',    icon: 'fa-skull' },
    'gerador':            { pt: 'Gerador',            en: 'Generator',       icon: 'fa-bolt' },
    'reparo':             { pt: 'Reparo',             en: 'Repair',          icon: 'fa-wrench' },
    'regressao':          { pt: 'Regressão',          en: 'Regression',      icon: 'fa-rotate-left' },
    'fim de jogo':        { pt: 'Fim de jogo',        en: 'Endgame',         icon: 'fa-flag-checkered' },
    'exaustao':           { pt: 'Exaustão',           en: 'Exhaustion',      icon: 'fa-battery-quarter' },
    'hemorragia':         { pt: 'Hemorragia',         en: 'Hemorrhage',      icon: 'fa-droplet' },
    'dilacerado':         { pt: 'Dilacerado',         en: 'Mangled',         icon: 'fa-bandage' },
    'quebrado':           { pt: 'Quebrado',           en: 'Broken',          icon: 'fa-bone' },
    'cegueira':           { pt: 'Cegueira',           en: 'Blindness',       icon: 'fa-eye-low-vision' },
    'alheio':             { pt: 'Alheio',             en: 'Oblivious',       icon: 'fa-eye-slash' },
    'lentidao':           { pt: 'Lentidão',           en: 'Hindered',        icon: 'fa-person-walking' },
    'portao':             { pt: 'Portão',             en: 'Gate',            icon: 'fa-door-open' },
    'totem':              { pt: 'Totem',              en: 'Totem',           icon: 'fa-fire' },
    'totem enfeiticado':  { pt: 'Totem Enfeitiçado',  en: 'Hex Totem',       icon: 'fa-fire-flame-curved' },
    'totem abencoado':    { pt: 'Totem Abençoado',    en: 'Boon Totem',      icon: 'fa-hands-praying' },
    'feitico':            { pt: 'Feitiço',            en: 'Hex',             icon: 'fa-hat-wizard' },
    'teste de pericia':   { pt: 'Teste de Perícia',   en: 'Skill Check',     icon: 'fa-crosshairs' },
    'tempo de recarga':   { pt: 'Tempo de recarga',   en: 'Cooldown',        icon: 'fa-hourglass-half' },
    'perseguicao':        { pt: 'Perseguição',        en: 'Chase',           icon: 'fa-route' },
    'obsessao':           { pt: 'Obsessão',           en: 'Obsession',       icon: 'fa-star-of-life' },
    'ataque':             { pt: 'Ataque',             en: 'Attack',          icon: 'fa-hand-fist' },
    'morrendo':           { pt: 'Morrendo',           en: 'Dying',           icon: 'fa-heart-crack' },
    'carregar':           { pt: 'Carregar',           en: 'Carrying',        icon: 'fa-person-carry-box' },
    'debater':            { pt: 'Debater',            en: 'Wiggle',          icon: 'fa-hand' },
    'item':               { pt: 'Item',               en: 'Item',            icon: 'fa-box-open' },
    'bau':                { pt: 'Baú',                en: 'Chest',           icon: 'fa-box' },
    'armario':            { pt: 'Armário',            en: 'Locker',          icon: 'fa-door-closed' },
    'porao':              { pt: 'Porão',              en: 'Basement',        icon: 'fa-stairs' },
    'rastro':             { pt: 'Rastro',             en: 'Trail',           icon: 'fa-shoe-prints' },
    'ruido':              { pt: 'Ruído',              en: 'Noise',           icon: 'fa-volume-high' },
    'notificacao':        { pt: 'Notificação',        en: 'Notification',    icon: 'fa-bell' },
    'sede de sangue':     { pt: 'Sede de Sangue',     en: 'Bloodlust',       icon: 'fa-droplet' },
    'poder do assassino': { pt: 'Poder do Assassino', en: 'Killer Power',    icon: 'fa-gem' },
    'ptb':                { pt: 'PTB',                en: 'PTB',             icon: 'fa-flask' },
};

// Reserva: só é usada em perks que NÃO têm "tags" no JSON (ex.: perks importados)
const AUTO_TAGS = [
    { k: 'cura',      rx: /\bcur(a|as|ar|ado|ada|ados|adas|ando|e|em)\b|kit medico|\bheal(s|ed|ing)?\b/ },
    { k: 'aura',      rx: /\baura/ },
    { k: 'exposto',   rx: /exposto|exposed/ },
    { k: 'furtividade', rx: /indetectavel|undetectable|furtiv|stealth/ },
    { k: 'celeridade', rx: /celeridade|\bhaste\b/ },
    { k: 'exaustao',  rx: /exaust|exhaust/ },
    { k: 'gerador',   rx: /gerador|geradores|generator/ },
    { k: 'gancho',    rx: /gancho|\bhook/ },
    { k: 'janela',    rx: /janela|window|vault/ },
    { k: 'barricada', rx: /barricada|palete|pallet/ },
    { k: 'portao',    rx: /portao|portoes|gate/ },
    { k: 'totem',     rx: /totem/ }
];

const TAGS_KEY = 'dbd_tags_v2';
let activeTags = new Set();
try { activeTags = new Set(JSON.parse(localStorage.getItem(TAGS_KEY) || '[]')); } catch (e) {}
let tagMode = 'any';           // 'any' | 'all'
let currentTab = 'main';
const tagCache = new Map();
const tagLabels = {};          // chave normalizada -> texto original visto no JSON

const tagKey = t => norm(t);
const capFirst = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

function tagInfo(key) {
    const m = TAG_META[key];
    const raw = capFirst(tagLabels[key] || key);
    return {
        label: currentLang === 'pt' ? (m ? m.pt : raw) : (m ? m.en : raw),
        icon: (m && m.icon) || 'fa-tag'
    };
}

// Tags do perk = campo "tags" do JSON (se existir); senão, detecção automática
function perkTags(p) {
    if (tagCache.has(p.id)) return tagCache.get(p.id);
    const set = new Set();
    if (Array.isArray(p.tags) && p.tags.length) {
        p.tags.forEach(t => {
            const k = tagKey(t);
            if (!k) return;
            if (!tagLabels[k]) tagLabels[k] = String(t).trim();
            set.add(k);
        });
    } else {
        const txt = norm([p.namePt, p.nameEn, p.desc, p.descEn].join(' '));
        AUTO_TAGS.forEach(t => { if (t.rx.test(txt)) set.add(t.k); });
    }
    if (p.ptb) { set.add('ptb'); if (!tagLabels.ptb) tagLabels.ptb = 'PTB'; }
    tagCache.set(p.id, set);
    return set;
}

function matchesTags(p) {
    if (!activeTags.size) return true;
    const t = perkTags(p), sel = [...activeTags];
    return tagMode === 'all' ? sel.every(x => t.has(x)) : sel.some(x => t.has(x));
}

// Perks que servem de base para as contagens: o lado da galeria (aba Todos os Perks) ou o lado da roleta
function tagContextPerks() {
    if (currentTab === 'perks') {
        return [...(perkGalleryRole === 'survivor' ? initialData.survivorPerks : initialData.killerPerks),
            ...customEntries.filter(e => e.category === 'perk' && e.role === perkGalleryRole)];
    }
    return getActivePerks();
}

// Chips criados a partir das tags que existem nos perks (mais usadas primeiro)
function tagChipsHtml(perks, selected) {
    const counts = new Map();
    perks.forEach(p => perkTags(p).forEach(k => counts.set(k, (counts.get(k) || 0) + 1)));
    selected.forEach(k => { if (!counts.has(k)) counts.set(k, 0); });
    return [...counts.entries()]
        .map(([k, n]) => ({ k, n, ...tagInfo(k) }))
        .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
        .map(t => `<button type="button" class="bd-chip ${selected.has(t.k) ? 'active' : ''}" data-tag="${esc(t.k)}">
            <i class="fa-solid ${t.icon}"></i> ${esc(t.label)}<small>${t.n}</small></button>`)
        .join('');
}

function renderTagChips() {
    const box = $('tagChips');
    if (!box) return;
    const perks = tagContextPerks();
    box.innerHTML = tagChipsHtml(perks, activeTags);

    // contador de perks elegíveis (na roleta respeita o acervo; na galeria só as tags)
    const n = perks.filter(p => (currentTab === 'perks' || !excludedPerks.has(p.id)) && matchesTags(p)).length;
    const pt = currentLang === 'pt';
    const st = $('tagStatus');
    if (st) {
        st.textContent = activeTags.size
            ? (currentTab === 'perks' ? (_L(`${n} perks no filtro`, `${n} perks match`, `${n} habilidades coinciden`))
                                      : (_L(`${n} perks elegíveis`, `${n} eligible perks`, `${n} habilidades disponibles`)))
            : '';
        st.style.color = (activeTags.size && currentTab !== 'perks' && n < 4) ? '#ef4444' : '';
    }

    // bolinha com a quantidade de tags ativas na aba lateral
    const badge = $('tagBadge');
    if (badge) {
        badge.textContent = activeTags.size;
        badge.style.display = activeTags.size ? '' : 'none';
    }
    const handle = $('tagHandle');
    if (handle) handle.title = _L('Filtrar por tags', 'Filter by tags', "Filtrar por etiquetas");
}

function saveTags() {
    try { localStorage.setItem(TAGS_KEY, JSON.stringify([...activeTags])); } catch (e) {}
}
function setTagMode(m) {
    tagMode = m;
    renderTagChips();
    renderPerkGallery();
}
function clearTags() {
    activeTags.clear();
    saveTags();
    renderTagChips();
    renderPerkGallery();
}


/* ==========================================================================
   MENU LATERAL DE TAGS (escondido, só uma aba na lateral esquerda)
   Criado por aqui mesmo: não precisa de HTML no index.html.
   Aparece nas abas "Modo Roleta" e "Todos os Perks".
   ========================================================================== */
const TAG_DRAWER_CSS = `
#tagDrawer{position:fixed;top:0;left:0;bottom:0;width:320px;max-width:86vw;z-index:45;display:flex;flex-direction:column;
  background:#1f242d;border-right:1px solid #2f3540;box-shadow:6px 0 24px rgba(0,0,0,.5);
  transform:translateX(-100%);transition:transform .25s ease}
#tagDrawer.open{transform:none}
#tagDrawer.no-tabs{display:none}
#tagHandle{position:absolute;top:50%;left:100%;transform:translateY(-50%);width:30px;height:104px;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;cursor:pointer;
  background:#1f242d;color:#00e5ff;border:1px solid #2f3540;border-left:none;border-radius:0 10px 10px 0;
  box-shadow:6px 0 14px rgba(0,0,0,.35)}
#tagHandle:hover{background:#2a303b}
#tagHandle .tg-chev{font-size:10px;transition:transform .25s ease}
#tagDrawer.open #tagHandle .tg-chev{transform:rotate(180deg)}
#tagBadge{min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#d78056;color:#fff;
  font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center}
.tg-head{display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding:.9rem 1rem .6rem;border-bottom:1px solid #2f3540}
.tg-title{font-size:.8rem;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#fff;display:flex;align-items:center;gap:.5rem}
.tg-title i{color:#00e5ff}
#tagClose{color:#9ca3af;padding:.25rem .4rem;cursor:pointer}
#tagClose:hover{color:#fff}
.tg-tools{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;padding:.7rem 1rem;border-bottom:1px solid #2f3540}
#tagStatus{flex:1 0 100%;font-size:11px;font-weight:700;color:#00e5ff;min-height:1rem}
#tagMode{width:auto;padding:.25rem .5rem;font-size:.75rem}
#tagClear{font-size:.75rem;color:#00e5ff;cursor:pointer;display:flex;align-items:center;gap:.25rem;margin-left:auto}
#tagClear:hover{text-decoration:underline}
#tagChips.tg-chips{flex:1;overflow-y:auto;padding:.8rem 1rem 1.2rem;align-content:flex-start}
html:not(.dark) #tagDrawer,html:not(.dark) #tagHandle{background:#fff;border-color:#e5e7eb;box-shadow:6px 0 20px rgba(0,0,0,.12)}
html:not(.dark) #tagHandle{color:#0e7490}
html:not(.dark) #tagHandle:hover{background:#f3f4f6}
html:not(.dark) .tg-head,html:not(.dark) .tg-tools{border-color:#e5e7eb}
html:not(.dark) .tg-title{color:#111827}
html:not(.dark) #tagStatus,html:not(.dark) #tagClear{color:#0e7490}
`;

function openTagDrawer() {
    const d = $('tagDrawer'), h = $('tagHandle');
    if (!d) return;
    d.classList.add('open');
    if (h) h.setAttribute('aria-expanded', 'true');
}
function closeTagDrawer() {
    const d = $('tagDrawer'), h = $('tagHandle');
    if (!d) return;
    d.classList.remove('open');
    if (h) h.setAttribute('aria-expanded', 'false');
}
function toggleTagDrawer() {
    const d = $('tagDrawer');
    if (!d) return;
    d.classList.contains('open') ? closeTagDrawer() : openTagDrawer();
}

// A aba lateral só existe na roleta e em "Todos os Perks"
function updateTagDrawerForTab() {
    const d = $('tagDrawer');
    if (!d) return;
    const ok = currentTab === 'main' || currentTab === 'perks';
    d.classList.toggle('no-tabs', !ok);
    if (!ok) closeTagDrawer();
    renderTagChips();
}

function initTagDrawer() {
    if ($('tagDrawer')) return;

    // remove a barra de tags antiga do index.html, se você ainda não a apagou (evita ids duplicados)
    const oldChips = $('tagChips');
    if (oldChips) (oldChips.closest('.bg-dbd-card') || oldChips.parentElement).remove();
    const oldPg = $('pgTags');
    if (oldPg) oldPg.remove();

    const st = document.createElement('style');
    st.textContent = TAG_DRAWER_CSS;
    document.head.appendChild(st);

    const d = document.createElement('aside');
    d.id = 'tagDrawer';
    d.setAttribute('aria-label', 'Tags');
    d.innerHTML = `
        <button type="button" id="tagHandle" aria-expanded="false" aria-controls="tagDrawer">
            <i class="fa-solid fa-tags"></i>
            <span id="tagBadge" style="display:none">0</span>
            <i class="fa-solid fa-chevron-right tg-chev"></i>
        </button>
        <div class="tg-head">
            <span class="tg-title"><i class="fa-solid fa-tags"></i> <span id="tagTitle">Filtrar por tags</span></span>
            <button type="button" id="tagClose" aria-label="Fechar"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="tg-tools">
            <span id="tagStatus"></span>
            <select id="tagMode" class="bd-field">
                <option value="any" id="tagModeAny">Qualquer tag</option>
                <option value="all" id="tagModeAll">Todas as tags</option>
            </select>
            <button type="button" id="tagClear"><i class="fa-solid fa-xmark"></i> <span>Limpar tags</span></button>
        </div>
        <div id="tagChips" class="bd-chips tg-chips"></div>`;
    document.body.appendChild(d);

    $('tagHandle').addEventListener('click', toggleTagDrawer);
    $('tagClose').addEventListener('click', closeTagDrawer);
    $('tagClear').addEventListener('click', clearTags);
    $('tagMode').addEventListener('change', e => setTagMode(e.target.value));
    $('tagChips').addEventListener('click', e => {
        const b = e.target.closest('[data-tag]');
        if (!b) return;
        const id = b.dataset.tag;
        activeTags.has(id) ? activeTags.delete(id) : activeTags.add(id);
        saveTags();
        renderTagChips();
        renderPerkGallery();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTagDrawer(); });

    updateLanguageUI();      // traduz os textos que acabaram de ser criados
    updateTagDrawerForTab();
}

document.addEventListener('DOMContentLoaded', initTagDrawer);


/* ==========================================================================
   REROLAR SÓ UM ELEMENTO (personagem, perk, item/poder ou add-on)
   Respeita travas, filtros do acervo, tags e evita perk repetido na build.
   ========================================================================== */
const REROLL_STEPS = 9;

// Pequena animação: vários valores aleatórios e o resultado final.
//   candidate() -> novo resultado (build inteira) | onStep(tmp) | onDone(final)
function animateReroll(candidate, onStep, onDone, beep, isAlive) {
    const finalRes = candidate();
    let n = 0;
    (function tick() {
        if (isAlive && !isAlive()) { onDone(null); return; }
        if (n < REROLL_STEPS) {
            if (beep) beep(300 + n * 30);
            onStep(candidate());
            n++;
            setTimeout(tick, 45 + n * 12);
        } else {
            onDone(finalRes);
        }
    })();
}

// Item / add-ons: devolve { make } (gera o novo item) ou { error } (mensagem para o usuário)
function itemRerollFactory(role, character, item, kind, n) {
    if (kind === 'item') {
        if (role === 'killer' && !getKillerPower(character)) {
            return { error: _L('Esse killer não tem poder cadastrado.', 'This killer has no power registered.', "Este asesino no tiene poder registrado.") };
        }
        return { make: () => rollItem(role, character) || item || { ...EMPTY_ITEM } };
    }
    const src = role === 'survivor'
        ? ((findSurvItem(item && item.namePt) || {}).found)
        : getKillerPower(character);
    if (!src) return { error: _L('Esse item não tem add-ons para rerrolar.', 'This item has no add-ons to reroll.', "Este objeto no tiene accesorios que volver a sortear.") };
    const names = [0, 1].map(i => (item.addons && item.addons[i]) ? item.addons[i].namePt : null);
    const pool = addonPairs(src).filter(a => a.pt !== names[0] && a.pt !== names[1]);
    if (!pool.length) return { error: _L('Não há outro add-on disponível.', 'No other add-on available.', "No hay otro accesorio disponible.") };
    return {
        make: () => {
            const nn = names.slice();
            nn[n - 1] = pick(pool).pt;
            return makeItemObj(role, character, item.namePt, nn.filter(Boolean));
        }
    };
}

function rerollOne(kind, idx) {
    if (isSpinning) return;
    const cur = currentRollResult;
    if (!cur || cur.role !== currentRole) {
        showToast(_L('Gire a roleta antes de rerrolar!', 'Spin the roulette before rerolling!', "¡Gira la ruleta antes de volver a sortear!"), 'error');
        return;
    }
    const role = cur.role;
    const locked = (kind === 'char' && locks.char)
        || (kind === 'perk' && locks.perks[idx])
        || ((kind === 'item' || kind === 'addon') && locks.item);
    if (locked) {
        showToast(_L('Esse slot está travado. Destrave para rerrolar.', 'This slot is locked. Unlock it to reroll.', "Esta casilla está bloqueada. Desbloquéala para volver a sortear."), 'error');
        return;
    }

    // Mesmos filtros do spinRoulette: acervo, tags e conteúdo Ptb
    const chars = RouletteRules.eligible(getActiveCharacters(), excludedCharacters, includePtb(), isPtb);
    const perks = RouletteRules.eligible(getActivePerks(), excludedPerks, includePtb(), isPtb, matchesTags);

    const parts = { char: false, perks: [false, false, false, false], items: false };
    let candidate;

    if (kind === 'char') {
        const pool = chars.filter(c => !cur.character || c.id !== cur.character.id);
        if (!pool.length) {
            showToast(_L('Não há outro personagem ativo no acervo.', 'No other active character in the pool.', "No hay otro personaje activo."), 'error');
            return;
        }
        parts.char = true;
        parts.items = role === 'killer';   // o poder do killer muda junto com ele
        candidate = () => {
            const character = pick(pool);
            return {
                ...cur,
                character,
                item: role === 'killer' ? (rollItem(role, character) || { ...EMPTY_ITEM }) : cur.item
            };
        };
    } else if (kind === 'perk') {
        const others = new Set(cur.perks.filter((p, i) => p && i !== idx).map(p => p.id));
        const mine = cur.perks[idx] && cur.perks[idx].id;
        const pool = perks.filter(p => !others.has(p.id) && p.id !== mine);
        if (!pool.length) {
            showToast(activeTags.size
                ? _L('Poucos perks com essas tags. Remova alguma tag ou ative mais perks no acervo.', 'Not enough perks with these tags. Remove a tag or enable more perks in the pool.', "Hay pocas habilidades con esas etiquetas. Quita alguna etiqueta o activa más habilidades.")
                : _L('Não há outro perk ativo no acervo.', 'No other active perk in the pool.', "No hay otra habilidad activa."), 'error');
            return;
        }
        parts.perks[idx] = true;
        candidate = () => {
            const np = cur.perks.slice();
            np[idx] = pick(pool);
            return { ...cur, perks: np };
        };
    } else {
        const f = itemRerollFactory(role, cur.character, cur.item || EMPTY_ITEM, kind, idx);
        if (f.error) { showToast(f.error, 'error'); return; }
        parts.items = true;
        candidate = () => ({ ...cur, item: f.make() });
    }

    isSpinning = true;
    animateReroll(
        candidate,
        tmp => renderResultDisplay(tmp, true, { ...parts, finale: false, revealedSlots: new Set() }),
        final => {
            isSpinning = false;
            if (!final) { resetResultDisplay(); return; }
            currentRollResult = { ...final, date: new Date().toLocaleDateString() };
            renderResultDisplay(currentRollResult, false, {
                ...parts, finale: false, revealedSlots: new Set(kind === 'perk' ? [idx] : [])
            });
            addToHistory(currentRollResult);
            announceBuild(currentRollResult);
            playBeepSound(880);
            showToast(_L('Rerrolado!', 'Rerolled!', "¡Nuevo sorteo listo!"), 'success');
        },
        playBeepSound,
        () => currentRole === role
    );
}

// Botões de rerrolar: desabilita os travados e ajusta os textos por idioma/lado
function updateRerollUI() {
    const set = (id, disabled, label) => {
        const b = $(id);
        if (!b) return;
        b.disabled = !!disabled;
        const t = disabled ? _L('Destrave para rerrolar', 'Unlock to reroll', "Desbloquea para volver a sortear") : label;
        b.title = t;
        b.setAttribute('aria-label', t);
    };
    const killer = currentRole === 'killer';
    set('rerollChar', locks.char, killer
        ? _L('Rerrolar só o personagem (o poder muda junto)', 'Reroll only the character (the power changes too)', "Volver a sortear solo el personaje (también cambia el poder)")
        : _L('Rerrolar só o personagem', 'Reroll only the character', "Volver a sortear solo el personaje"));
    [0, 1, 2, 3].forEach(i => set('rerollPerk' + i, locks.perks[i], _L('Rerrolar só este perk', 'Reroll only this perk', "Volver a sortear solo esta habilidad")));
    set('rerollItem', locks.item, killer
        ? _L('Rerrolar os add-ons do poder', 'Reroll the power add-ons', "Volver a sortear los accesorios del poder")
        : _L('Rerrolar só o item (e add-ons)', 'Reroll only the item (and add-ons)', "Volver a sortear solo el objeto y sus accesorios"));
    [1, 2].forEach(n => set('rerollAddon' + n, locks.item, _L('Rerrolar só este add-on', 'Reroll only this add-on', "Volver a sortear solo este accesorio")));
}


/* ==========================================================================
   ATALHOS DE TECLADO
   ========================================================================== */
function isTypingTarget(el) {
    if (!el || !el.tagName) return false;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) return true;
    if (tag === 'INPUT') {
        return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image']
            .includes((el.type || '').toLowerCase());
    }
    return false;
}

function anyModalOpen() {
    return ['importModal', 'importPerksJsonModal', 'imageModal'].some(id => {
        const m = $(id);
        return m && !m.classList.contains('hidden');
    });
}

// Interpreta as teclas da roleta. "api" diz o que cada ação faz na aba atual.
function routeRollKeys(e, api) {
    const key = e.key || '';
    const code = e.code || '';
    const lower = key.toLowerCase();
    const isSpace = key === ' ' || code === 'Space';
    // Espaço em botão/link/checkbox mantém o comportamento nativo (acessibilidade)
    const onInteractive = !!(e.target && e.target.closest &&
        e.target.closest('button, a[href], summary, input, [role="tab"], label'));

    if ((isSpace && !onInteractive) || lower === 'r') {
        e.preventDefault();
        api.spin();
        return true;
    }
    const dm = /^(?:Digit|Numpad)([1-4])$/.exec(code);
    if (dm && api.lock) {
        e.preventDefault();
        const i = parseInt(dm[1], 10) - 1;
        e.shiftKey ? api.reroll('perk', i) : api.lock('perk', i);
        return true;
    }
    if (lower === 'c' && api.lock) {
        e.preventDefault();
        e.shiftKey ? api.reroll('char') : api.lock('char');
        return true;
    }
    if (lower === 'i' && api.lock) {
        e.preventDefault();
        e.shiftKey ? api.reroll('item') : api.lock('item');
        return true;
    }
    if (lower === 's' && api.save) { e.preventDefault(); api.save(); return true; }
    if (lower === 'q' && api.role) { e.preventDefault(); api.role(); return true; }
    if (lower === 'f' && api.fav) { e.preventDefault(); api.fav(); return true; }
    return false;
}

const mainKeysApi = {
    spin: () => spinRoulette(),
    lock: (kind, i) => {
        if (kind === 'item' && currentRole === 'killer') return;   // poder do killer não tem trava
        toggleLock(kind, i);
    },
    reroll: (kind, i) => rerollOne(kind, i),
    save: () => saveCurrentBuild(),
    role: () => { if (!isSpinning) setRole(currentRole === 'survivor' ? 'killer' : 'survivor'); },
    fav: () => favoriteCurrentRoll()
};

const squadKeysApi = {
    spin: () => spinSquadRoulette(),
    save: () => { if (typeof saveCurrentSquad === 'function') saveCurrentSquad(); }
};

function shortcutsHelpHtml() {
    const kb = (...keys) => keys.map(k => `<kbd>${k}</kbd>`).join(' ');
    const row = (keys, desc) => `<div class="bd-keys-row"><span>${keys}</span><span>${desc}</span></div>`;
    return `
    <div class="bd-keys-card" tabindex="-1">
        <div class="bd-keys-head">
            <h2 id="bdKeysTitle">${_L('Atalhos de teclado', 'Keyboard shortcuts', "Atajos de teclado")}</h2>
            <button type="button" class="bd-btn bd-btn-sm" data-keys-close onclick="toggleShortcutsHelp(false)" aria-label="${_L('Fechar', 'Close', "Cerrar")}"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="bd-keys-group">${_L('Roleta e Roleta de Classes', 'Roulette and Class Roulette', "Ruleta y ruleta de clases")}</div>
        ${row(kb(_L('Espaço', 'Space', "Espacio")) + ' ' + kb('R'), _L('Girar a roleta', 'Spin the roulette', "Girar la ruleta"))}
        ${row(kb('1') + '–' + kb('4'), _L('Travar / destravar o perk', 'Lock / unlock the perk', "Bloquear o desbloquear la habilidad"))}
        ${row(kb('C'), _L('Travar o personagem', 'Lock the character', "Bloquear el personaje"))}
        ${row(kb('I'), _L('Travar o item (Survivor)', 'Lock the item (Survivor)', "Bloquear el objeto (superviviente)"))}
        ${row(kb('Shift') + '+' + kb('1') + '–' + kb('4'), _L('Rerrolar só aquele perk', 'Reroll only that perk', "Volver a sortear solo esa habilidad"))}
        ${row(kb('Shift') + '+' + kb('C'), _L('Rerrolar só o personagem', 'Reroll only the character', "Volver a sortear solo el personaje"))}
        ${row(kb('Shift') + '+' + kb('I'), _L('Rerrolar item / add-ons', 'Reroll item / add-ons', "Volver a sortear objeto y accesorios"))}
        ${row(kb('S'), _L('Salvar build', 'Save build', "Guardar configuración"))}
        ${row(kb('F'), _L('Favoritar o sorteio atual (só na Roleta)', 'Favorite the current roll (Roulette only)', "Añadir el sorteo a favoritos (solo ruleta)"))}
        ${row(kb('Q'), _L('Alternar Survivor / Killer', 'Switch Survivor / Killer', "Cambiar entre superviviente y asesino"))}
        <div class="bd-keys-group">Squad</div>
        ${row(kb(_L('Espaço', 'Space', "Espacio")) + ' ' + kb('R'), _L('Sortear o squad', 'Roll the squad', "Sortear el escuadrón"))}
        ${row(kb('S'), _L('Salvar squad', 'Save squad', "Guardar escuadrón"))}
        <div class="bd-keys-group">${_L('Geral', 'General', "General")}</div>
        ${row(kb('?') + ' ' + kb('H'), _L('Abrir / fechar esta ajuda', 'Open / close this help', "Abrir o cerrar esta ayuda"))}
        ${row(kb('Esc'), _L('Fechar', 'Close', "Cerrar"))}
        <p class="bd-hint" style="margin-top:.9rem">${_L('Os atalhos não funcionam enquanto você digita em um campo de texto.', 'Shortcuts are off while you type in a text field.', "Los atajos se desactivan al escribir en un campo.")}</p>
    </div>`;
}

let _keysLastFocus = null;
function toggleShortcutsHelp(force) {
    let m = $('bdShortcutsModal');
    if (!m) {
        m = document.createElement('div');
        m.id = 'bdShortcutsModal';
        m.className = 'bd-keys-modal hidden';
        m.setAttribute('role', 'dialog');
        m.setAttribute('aria-modal', 'true');
        m.setAttribute('aria-labelledby', 'bdKeysTitle');
        m.addEventListener('click', e => { if (e.target === m) toggleShortcutsHelp(false); });
        document.body.appendChild(m);
    }
    const open = typeof force === 'boolean' ? force : m.classList.contains('hidden');
    if (open) {
        _keysLastFocus = document.activeElement;
        m.innerHTML = shortcutsHelpHtml();
        m.classList.remove('hidden');
        const c = m.querySelector('[data-keys-close]');
        if (c) c.focus();
    } else {
        m.classList.add('hidden');
        if (_keysLastFocus && _keysLastFocus.focus) _keysLastFocus.focus();
    }
}

function initKeyboardShortcuts() {
    if (window._bdKeysBound) return;
    window._bdKeysBound = true;

    // Clique de mouse num botão tira o foco dele: assim o Espaço volta a girar a roleta
    document.addEventListener('click', e => {
        if (e.pointerType !== 'mouse') return;
        const b = e.target.closest && e.target.closest(
            'button.dbd-action-btn, button.dbd-spin-btn, button.bd-lock, button.bd-reroll, button.dbd-seg-btn, button.dbd-tab');
        if (b && !b.closest('dialog') && !b.hasAttribute('aria-haspopup')) setTimeout(() => { if (document.activeElement === b) b.blur(); }, 0);
    });

    document.addEventListener('keydown', e => {
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
        if ($('poolDialog').open) return;
        const key = e.key || '';
        const help = $('bdShortcutsModal');
        const helpOpen = !!help && !help.classList.contains('hidden');

        if (key === 'Escape') {
            if (helpOpen) { e.preventDefault(); toggleShortcutsHelp(false); }
            return;
        }
        if (isTypingTarget(e.target)) return;

        if (helpOpen) {
            if (key === 'Tab') {          // mantém o foco dentro da janela
                e.preventDefault();
                const c = help.querySelector('[data-keys-close]');
                if (c) c.focus();
            } else if (key === '?' || key.toLowerCase() === 'h') {
                e.preventDefault();
                toggleShortcutsHelp(false);
            }
            return;
        }
        if (key === '?' || (key.toLowerCase() === 'h' && !e.shiftKey)) {
            e.preventDefault();
            toggleShortcutsHelp(true);
            return;
        }
        if (anyModalOpen()) return;

        if (currentTab === 'main') routeRollKeys(e, mainKeysApi);
        else if (currentTab === 'squad') routeRollKeys(e, squadKeysApi);
        else if (currentTab === 'classes' && window.crKeysApi) routeRollKeys(e, window.crKeysApi);
    });
}


/* ==========================================================================
   ACESSIBILIDADE
   ========================================================================== */
// Lê o resultado em voz alta para quem usa leitor de tela
function announceBuild(res) {
    const el = $('srAnnounce');
    if (!el || !res) return;
    const perks = (res.perks || []).filter(Boolean).map(p => nm(p)).join(', ');
    const it = res.item || EMPTY_ITEM;
    el.textContent = ''; // força nova leitura mesmo se o texto for igual
    setTimeout(() => {
        el.textContent = _L(
            `Loadout: ${nm(res.character)}. Perks: ${perks}. Item: ${nm(it)}.`,
            `Loadout: ${nm(res.character)}. Perks: ${perks}. Item: ${nm(it)}.`, `Configuración: ${nm(res.character)}. Habilidades: ${perks}. Objeto: ${nm(it)}.`);
    }, 50);
}

// Papéis ARIA das abas (também vale para a aba "Roleta de Classes", criada por JS)
function syncTabA11y() {
    document.querySelectorAll('.dbd-nav .dbd-tab').forEach(b => {
        const m = /^tab(.+)Btn$/.exec(b.id || '');
        if (b.classList.contains('is-active')) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
        if (!m) return;
        const pane = document.getElementById('tab' + m[1]);
        if (pane) {
            b.setAttribute('aria-controls', pane.id);
            pane.setAttribute('role', 'region');
            pane.setAttribute('aria-labelledby', b.id);
        }
    });
}

// Textos de acessibilidade que dependem do idioma
function applyA11yLabels() {
    const set = (id, attr, val) => { const el = $(id); if (el) el.setAttribute(attr, val); };
    const skip = $('skipLink');
    if (skip) skip.textContent = _L('Pular para o conteúdo', 'Skip to content', "Saltar al contenido");
    set('mainNav', 'aria-label', _L('Seções do app', 'App sections', "Secciones de la aplicación"));
    set('langPtBtn', 'aria-label', _L('Português', 'Portuguese', "Portugués"));
    set('langEnBtn', 'aria-label', 'English');
    set('langPtBtn', 'aria-pressed', currentLang === 'pt' ? 'true' : 'false');
    set('langEnBtn', 'aria-pressed', currentLang === 'en' ? 'true' : 'false');
    set('btnShortcuts', 'title', _L('Atalhos de teclado (?)', 'Keyboard shortcuts (?)', "Atajos de teclado (?)"));
    set('btnShortcuts', 'aria-label', _L('Atalhos de teclado', 'Keyboard shortcuts', "Atajos de teclado"));
    set('btnSpin', 'title', _L('Atalho: Espaço ou R', 'Shortcut: Space or R', "Atajo: Espacio o R"));
    const th = document.querySelector('[onclick="toggleTheme()"]');
    if (th) th.setAttribute('aria-label', _L('Alternar tema claro/escuro', 'Toggle light/dark theme', "Cambiar entre tema claro y oscuro"));
}

// Ícones decorativos escondidos do leitor, imagens com alt vazio e botões só-ícone com nome
function a11yScan(root) {
    if (!root || root.nodeType !== 1) return;
    const all = sel => {
        const list = [...root.querySelectorAll(sel)];
        if (root.matches && root.matches(sel)) list.unshift(root);
        return list;
    };
    all('i[class*="fa-"]:not([aria-hidden])').forEach(el => el.setAttribute('aria-hidden', 'true'));
    all('img:not([alt])').forEach(el => el.setAttribute('alt', ''));
    all('button:not([aria-label]), a.bd-btn:not([aria-label]), a.dbd-action-btn:not([aria-label])').forEach(el => {
        if (!el.textContent.trim() && el.title) el.setAttribute('aria-label', el.title);
    });
}

function initA11y() {
    if (window._bdA11yInit) return;
    window._bdA11yInit = true;
    a11yScan(document.body);

    // Só examina nós novos (barato mesmo com as listas grandes do app)
    let queue = [], scheduled = false;
    const flush = () => { scheduled = false; const q = queue; queue = []; q.forEach(a11yScan); };
    new MutationObserver(muts => {
        muts.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) queue.push(n); }));
        if (queue.length && !scheduled) { scheduled = true; requestAnimationFrame(flush); }
    }).observe(document.body, { childList: true, subtree: true });

    // Setas ← → Home End navegam entre as abas
    const nav = $('mainNav');
    if (nav) nav.addEventListener('keydown', e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        const tabs = [...nav.querySelectorAll('.dbd-tab, .dbd-nav-trigger')].filter(el => el.getClientRects().length);
        const i = tabs.indexOf(document.activeElement);
        if (i < 0) return;
        e.preventDefault();
        const n = e.key === 'Home' ? 0
            : e.key === 'End' ? tabs.length - 1
            : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[n].focus();
    });

    // A aba "Roleta de Classes" é criada depois: atualiza os papéis quando ela existir
    window.addEventListener('load', syncTabA11y);
}

/* ==========================================================================
   ABA "PAGUE UM CAFEZINHO" (LIVEPIX) + FOOTER AUTOMÁTICO
   ========================================================================== */
(function () {
    'use strict';

    // Se quiser deixar um link de widget fixo para todos os visitantes, coloque aqui
    const DEFAULT_WIDGET_URL = '';
    // Caminho da imagem fixa do QR Code (ex.: './css/img/qrpix.png')
    const DEFAULT_QR_SRC = './css/img/qrpix.png';

    const WIDGET_STORAGE_KEY = 'dbd_livepix_widget_url';
    const QR_STORAGE_KEY = 'dbd_livepix_qr_src';

    const COFFEE_CSS = `
#coffeeHandle {
  position: fixed;
  top: 50%;
  right: 0;
  transform: translateY(-50%);
  z-index: 44;
  width: 34px;
  min-height: 196px;
  padding: 10px 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  background: var(--bg-surface, #12141a);
  color: var(--text-primary, #eceae4);
  border: 1px solid var(--border-subtle, rgba(255,255,255,0.12));
  border-right: none;
  border-radius: 10px 0 0 10px;
  box-shadow: -6px 0 20px rgba(0,0,0,0.45);
  transition: background 0.15s ease, border-color 0.15s ease;
}
#coffeeHandle:hover {
  background: var(--bg-elevated, #1a1d24);
  border-color: var(--accent-crimson, #b91c28);
}
#coffeeHandle .cf-icon {
  color: #f59e0b;
  font-size: 13px;
  flex-shrink: 0;
}
#coffeeHandle .cf-label {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  line-height: 1.1;
  white-space: nowrap;
  display: inline-block;
}

@media (max-width: 767px) {
  #coffeeHandle {
    top: auto;
    bottom: env(safe-area-inset-bottom, 0px);
    left: 50%;
    right: auto;
    transform: translateX(-50%);
    width: auto;
    max-width: calc(100vw - 24px);
    min-height: 0;
    height: 34px;
    padding: 0 14px;
    flex-direction: row;
    gap: 6px;
    border: 1px solid var(--border-subtle, rgba(255,255,255,0.14));
    border-bottom: none;
    border-radius: 10px 10px 0 0;
    box-shadow: 0 -4px 18px rgba(0,0,0,0.45);
  }
  #coffeeHandle .cf-label {
    writing-mode: horizontal-tb;
    transform: none;
    white-space: nowrap;
    font-size: 11px;
  }
  body {
    padding-bottom: calc(44px + env(safe-area-inset-bottom, 0px)) !important;
  }
}

#coffeeModal {
  position: fixed;
  inset: 0;
  z-index: 65;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(0, 0, 0, 0.78);
  backdrop-filter: blur(4px);
}
#coffeeModal.hidden {
  display: none;
}
.cf-card {
  width: 100%;
  max-width: 28rem;
  background: var(--bg-surface, #12141a);
  border: 1px solid var(--border-strong, rgba(255,255,255,0.18));
  border-radius: 12px;
  padding: 1.25rem;
  box-shadow: var(--shadow-pop, 0 16px 36px rgba(0,0,0,0.65));
  color: var(--text-primary, #eceae4);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
.cf-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 1.75rem 0.75rem;
  border-bottom: 1px solid var(--border-subtle, rgba(255,255,255,0.10));
}
.cf-close {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
}
.cf-widget-frame {
  width: 100%;
  aspect-ratio: 4 / 3;
  min-height: 260px;
  border-radius: 10px;
  border: 1px solid var(--border-strong, rgba(255,255,255,0.16));
  background: #ffffff;
  overflow: hidden;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px;
}
.cf-widget-frame iframe,
.cf-widget-frame img {
  width: 100%;
  height: 100%;
  border: 0;
  object-fit: contain;
}
`;

    function cfText() {
        const pt = (typeof currentLang === 'undefined' ? 'pt' : currentLang) === 'pt';
        return {
            handle: _L('Gostou? Pague um cafezinho', 'Enjoyed it? Buy me a coffee', "¿Te gustó? Invítame a un café"),
            modalTitle: _L('Quer pagar um cafezinho para o Astofer?', 'Want to buy Astofer a coffee?', "¿Quieres invitar a Astofer a un café?"),
            modalSub: _L('O projeto te ajudou em algo? Leia o Qrcode abaixo e deixe uma doação.', 'Did this project help you? Scan the QR code below and leave a donation.', "Si el proyecto te ayudó, escanea el código QR para hacer una donación."),
            urlLabel: _L('Link do widget LivePix', 'LivePix widget link', "Enlace del widget de LivePix"),
            urlPlaceholder: 'https://...',
            openBtn: _L('Abrir', 'Open', "Abrir"),
            emptyWidget: _L('QR Code não encontrado.', 'QR Code not found.', "No se encontró el código QR."),
            closeBtn: _L('Fechar', 'Close', "Cerrar"),
            rights: _L('todos os direitos reservados', 'all rights reserved', "todos los derechos reservados")
        };
    }

    function getWidgetUrl() {
        try {
            return (localStorage.getItem(WIDGET_STORAGE_KEY) || DEFAULT_WIDGET_URL).trim();
        } catch (e) {
            return DEFAULT_WIDGET_URL.trim();
        }
    }

    function setWidgetUrl(val) {
        try {
            localStorage.setItem(WIDGET_STORAGE_KEY, (val || '').trim());
        } catch (e) {}
        renderCoffeeWidget();
    }

    function getQrSrc() {
        try {
            return (localStorage.getItem(QR_STORAGE_KEY) || DEFAULT_QR_SRC).trim();
        } catch (e) {
            return DEFAULT_QR_SRC.trim();
        }
    }

    function renderCoffeeWidget() {
        const frame = document.getElementById('cfWidgetIframe');
        const qrImg = document.getElementById('cfQrImg');
        const empty = document.getElementById('cfWidgetEmpty');
        const openBtn = document.getElementById('cfOpenUrlBtn');
        const url = getWidgetUrl();
        const qr = getQrSrc();
        const isValidUrl = /^https?:\/\//i.test(url);

        if (openBtn) {
            if (isValidUrl) {
                openBtn.href = url;
                openBtn.classList.remove('opacity-50', 'pointer-events-none');
            } else {
                openBtn.removeAttribute('href');
                openBtn.classList.add('opacity-50', 'pointer-events-none');
            }
        }

        if (!frame || !qrImg || !empty) return;

        if (isValidUrl) {
            frame.src = url;
            frame.classList.remove('hidden');
            qrImg.classList.add('hidden');
            empty.classList.add('hidden');
        } else if (qr) {
            frame.removeAttribute('src');
            frame.classList.add('hidden');
            qrImg.src = qr;
            qrImg.classList.remove('hidden');
            empty.classList.add('hidden');
        } else {
            frame.removeAttribute('src');
            frame.classList.add('hidden');
            qrImg.removeAttribute('src');
            qrImg.classList.add('hidden');
            empty.classList.remove('hidden');
        }
    }

    function openCoffeeModal() {
        const m = document.getElementById('coffeeModal');
        if (!m) return;
        syncCoffeeTexts();
        renderCoffeeWidget();
        m.classList.remove('hidden');
    }

    function closeCoffeeModal() {
        const m = document.getElementById('coffeeModal');
        if (m) m.classList.add('hidden');
    }

    function ensureFooter() {
        const year = new Date().getFullYear();
        const t = cfText();
        let footer = document.getElementById('siteFooter');
        if (!footer) {
            footer = document.createElement('footer');
            footer.id = 'siteFooter';
            footer.className = 'border-t border-neutral-800/80 bg-dbd-card/60 py-4 px-4 text-center text-xs text-dbd-muted';
            footer.innerHTML = `
                <div class="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-1.5">
                    <span>© <span id="footerYear">${year}</span></span>
                    <strong class="text-white font-bold">Astofer</strong>
                    <span id="footerRights">${t.rights}</span>
                </div>`;
            const main = document.getElementById('mainContent');
            if (main && main.parentNode) {
                main.insertAdjacentElement('afterend', footer);
            } else {
                document.body.appendChild(footer);
            }
            return;
        }
        const yearEl = document.getElementById('footerYear');
        const rightsEl = document.getElementById('footerRights');
        if (yearEl) yearEl.textContent = String(year);
        if (rightsEl) rightsEl.textContent = t.rights;
    }

    function syncCoffeeTexts() {
        const t = cfText();
        const lbl = document.getElementById('cfHandleLabel');
        if (lbl) lbl.textContent = t.handle;

        const title = document.getElementById('cfModalTitleText');
        const sub = document.getElementById('cfModalSub');
        const emptyTxt = document.getElementById('cfWidgetEmptyText');
        const urlLbl = document.getElementById('cfUrlLabel');
        const urlInp = document.getElementById('cfUrlInput');
        const openBtn = document.getElementById('cfOpenUrlBtn');
        const closeBtn = document.getElementById('cfCloseBtn');

        if (title) title.textContent = t.modalTitle;
        if (sub) sub.textContent = t.modalSub;
        if (emptyTxt) emptyTxt.textContent = t.emptyWidget;
        if (urlLbl) urlLbl.textContent = t.urlLabel;
        if (urlInp) urlInp.placeholder = t.urlPlaceholder;
        if (openBtn) openBtn.innerHTML = `<i class="fa-solid fa-arrow-up-right-from-square"></i> <span>${t.openBtn}</span>`;
        if (closeBtn) closeBtn.setAttribute('aria-label', t.closeBtn);

        ensureFooter();
    }

    function initCoffeeAndFooter() {
        if (!document.getElementById('coffeeStyle')) {
            const st = document.createElement('style');
            st.id = 'coffeeStyle';
            st.textContent = COFFEE_CSS;
            document.head.appendChild(st);
        }

        if (!document.getElementById('coffeeHandle')) {
            const handle = document.createElement('button');
            handle.type = 'button';
            handle.id = 'coffeeHandle';
            handle.setAttribute('aria-haspopup', 'dialog');
            handle.innerHTML = `
                <i class="fa-solid fa-mug-hot cf-icon" aria-hidden="true"></i>
                <span id="cfHandleLabel" class="cf-label"></span>
            `;
            handle.addEventListener('click', openCoffeeModal);
            document.body.appendChild(handle);
        }

        if (!document.getElementById('coffeeModal')) {
            const modal = document.createElement('div');
            modal.id = 'coffeeModal';
            modal.className = 'hidden';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.setAttribute('aria-labelledby', 'cfModalTitleText');
            modal.innerHTML = `
                <div class="cf-card">
                    <div class="cf-head">
                        <h2 class="text-base font-black uppercase tracking-wider text-white text-center flex items-center justify-center gap-2">
                            <i class="fa-solid fa-mug-hot text-amber-400"></i>
                            <span id="cfModalTitleText"></span>
                        </h2>
                        <button type="button" id="cfCloseBtn" class="cf-close text-neutral-400 hover:text-white p-1">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    <p id="cfModalSub" class="text-xs text-dbd-muted text-center"></p>

                    <div class="cf-widget-frame">
                        <iframe id="cfWidgetIframe" title="LivePix Widget" loading="lazy" allow="payment" class="hidden"></iframe>
                        <img id="cfQrImg" alt="LivePix QR Code" class="hidden">
                        <div id="cfWidgetEmpty" class="w-full h-full flex flex-col items-center justify-center text-center text-neutral-600 px-4">
                            <i class="fa-solid fa-qrcode text-4xl mb-2"></i>
                            <div id="cfWidgetEmptyText" class="text-xs font-bold"></div>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            modal.addEventListener('click', e => {
                if (e.target === modal) closeCoffeeModal();
            });
            document.getElementById('cfCloseBtn').addEventListener('click', closeCoffeeModal);

            const urlInp = document.getElementById('cfUrlInput');
            if (urlInp) {
                urlInp.value = getWidgetUrl();
                urlInp.addEventListener('input', () => setWidgetUrl(urlInp.value));
            }

            document.addEventListener('keydown', e => {
                if (e.key === 'Escape') closeCoffeeModal();
            });
        }

        if (typeof window.setLanguage === 'function' && !window._coffeeLangWrapped) {
            window._coffeeLangWrapped = true;
            const prevSetLanguage = window.setLanguage;
            window.setLanguage = function (lang) {
                prevSetLanguage(lang);
                syncCoffeeTexts();
            };
        }

        syncCoffeeTexts();
        renderCoffeeWidget();
        requestAnimationFrame(syncCoffeeTexts);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initCoffeeAndFooter);
    } else {
        initCoffeeAndFooter();
    }
})();
