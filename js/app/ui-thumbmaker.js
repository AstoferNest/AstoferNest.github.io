// Thumbnail editor, project files, layer controls and undo history.

/* ==========================================================================
   THUMBMAKER LIVRE (16:9 & 9:16 · CAMADAS ILIMITADAS · PROJETO JSON)
   ========================================================================== */
const THUMB_RATIOS = {
    '16:9': { w: 1280, h: 720, cls: 'is-16-9' },
    '9:16': { w: 1080, h: 1920, cls: 'is-9-16' }
};

let thumbRatio = '16:9';
let selectedThumbId = 'bg';
let thumbDragging = null;
const thumbImgCache = new Map();

function uidThumb(prefix = 'layer') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function createDefaultThumbState(ratio = '16:9') {
    return {
        ratio,
        bg: { id: 'bg', type: 'bg', label: 'Fundo', visible: true, x: 0.5, y: 0.5, scale: 1.0, rot: 0, src: '',opacity: 1 },
        items: []
    };
}

let thumbState = createDefaultThumbState('16:9');

function loadThumbImageElement(src) {
    if (!src) return Promise.resolve(null);
    if (thumbImgCache.has(src)) return Promise.resolve(thumbImgCache.get(src));
    return new Promise(resolve => {
        const im = new Image();
        im.crossOrigin = 'anonymous';
        im.onload = () => {
            thumbImgCache.set(src, im);
            resolve(im);
        };
        im.onerror = () => resolve(null);
        im.src = src;
    });
}

function getFirstAvailableSrc(cands) {
    return Array.isArray(cands) && cands.length ? cands[0] : '';
}

function getSelectedThumbLayer() {
    if (selectedThumbId === 'bg') return thumbState.bg;
    return thumbState.items.find(it => it.id === selectedThumbId) || null;
}

function applyPresetLikeRef() {
    const role = currentRole || 'survivor';
    const chars = (role === 'survivor' ? initialData.survivors : initialData.killers) || [];
    const perks = (role === 'survivor' ? initialData.survivorPerks : initialData.killerPerks) || [];

    const ch = (currentRollResult && currentRollResult.character) || chars[0] || null;
    const pkList = (currentRollResult && Array.isArray(currentRollResult.perks) && currentRollResult.perks.length === 4)
        ? currentRollResult.perks
        : shuffle(perks).slice(0, 4);

    const isVert = thumbRatio === '9:16';
    thumbState = createDefaultThumbState(thumbRatio);
    thumbState.bg.src = getFirstAvailableSrc(imgPaths('personagens/fundo_pdbd.png'));

    const pScale = isVert ? 0.92 : 1.0;
    const perkCoords = [
        { x: isVert ? 0.25 : 0.27, y: isVert ? 0.36 : 0.31, rot: -12, scale: pScale },
        { x: isVert ? 0.75 : 0.73, y: isVert ? 0.31 : 0.28, rot: 12,  scale: pScale },
        { x: isVert ? 0.22 : 0.21, y: isVert ? 0.62 : 0.66, rot: -16, scale: pScale * 1.05 },
        { x: isVert ? 0.78 : 0.79, y: isVert ? 0.64 : 0.65, rot: 15,  scale: pScale * 1.05 }
    ];

    pkList.forEach((p, idx) => {
        if (!p) return;
        thumbState.items.push({
            id: uidThumb('perk'),
            type: 'perk',
            label: nm(p),
            visible: true,
            x: perkCoords[idx].x,
            y: perkCoords[idx].y,
            scale: perkCoords[idx].scale,
            rot: perkCoords[idx].rot,
            src: getFirstAvailableSrc(entryImgs(p))
        });
    });

    if (ch) {
        const chItem = {
            id: uidThumb('char'),
            type: 'char',
            label: nm(ch),
            visible: true,
            x: 0.5,
            y: isVert ? 0.55 : 0.57,
            scale: isVert ? 1.15 : 1.0,
            rot: 0,
            src: getFirstAvailableSrc(entryImgs(ch))
        };
        thumbState.items.push(chItem);
        selectedThumbId = chItem.id;
    }

    renderThumbLayerList();
    syncThumbControlsToSelected();
    renderThumbCanvas();
    pushThumbHistory();
    showToast(_L('Exemplo aplicado no Thumbmaker!', 'Preset applied to Thumbmaker!', "¡Ejemplo aplicado al editor de miniaturas!"), 'success');
}

function loadCurrentBuildIntoThumb() {
    if (!currentRollResult) {
        showToast(_L('Gire a roleta primeiro ou use Exemplo Estilo Card!', 'Spin the roulette first!', "¡Gira la ruleta primero!"), 'error');
        return;
    }
    applyPresetLikeRef();
}

function setThumbRatio(ratio) {
    if (!THUMB_RATIOS[ratio]) return;
    thumbRatio = ratio;
    thumbState.ratio = ratio;

    const cfg = THUMB_RATIOS[ratio];
    const canvas = $('thumbCanvas');
    const wrap = $('thStageWrap');
    const dims = $('thCanvasDims');
    if (canvas) { canvas.width = cfg.w; canvas.height = cfg.h; }
    if (wrap) {
        wrap.classList.remove('is-16-9', 'is-9-16');
        wrap.classList.add(cfg.cls);
    }
    if (dims) dims.textContent = `${cfg.w} × ${cfg.h}`;

    $('thRatio169').className = ratio === '16:9' ? 'dbd-seg-btn is-surv is-active' : 'dbd-seg-btn is-surv';
    $('thRatio916').className = ratio === '9:16' ? 'dbd-seg-btn is-surv is-active' : 'dbd-seg-btn is-surv';

    renderThumbCanvas();
}

function renderThumbLayerList() {
    const box = $('thLayerTabs');
    const countEl = $('thLayerCount');
    if (!box) return;

    const all = [thumbState.bg, ...thumbState.items];
    if (countEl) countEl.textContent = all.length;

    box.innerHTML = all.map(l => {
        const icon = l.type === 'bg' ? 'fa-panorama'
            : (l.type === 'char' ? 'fa-user'
            : (l.type === 'perk' ? 'fa-gem'
            : (l.type === 'text' ? 'fa-font' : 'fa-image')));
        const activeCls = l.id === selectedThumbId ? 'active' : '';
        const eyeCls = l.visible === false ? 'opacity-50' : '';
        return `<button type="button" data-layer-id="${esc(l.id)}" onclick="selectThumbLayer('${esc(l.id)}')" class="bd-chip ${activeCls} ${eyeCls}">
            <i class="fa-solid ${icon}"></i> ${esc(thLayerLabel(l))}
        </button>`;
    }).join('');
}

function selectThumbLayer(id) {
    selectedThumbId = id;
    renderThumbLayerList();
    syncThumbControlsToSelected();
    renderThumbCanvas();
}

function syncThumbControlsToSelected() {
    const l = getSelectedThumbLayer();
    const imgCtrl = $('thImageControls');
    const txtCtrl = $('thTextControls');
    const replaceBtn = $('thReplaceImgBtn');
    const nameEl = $('thSelectedName');

    if (!l) {
        if (nameEl) nameEl.textContent = _L('Nenhuma camada', 'No layer', "Sin capa");
        return;
    }

    if (nameEl) nameEl.textContent = thLayerLabel(l);
    if ($('thLayerVisible')) $('thLayerVisible').checked = l.visible !== false;
    const opPct = Math.round((l.opacity != null ? l.opacity : (l.type === 'bg' ? 0.45 : 1)) * 100);
    if ($('thOpacityRange')) $('thOpacityRange').value = opPct;
    if ($('thOpacityVal')) $('thOpacityVal').textContent = `${opPct}%`;
    

    if (l.type === 'text') {
        if (imgCtrl) imgCtrl.classList.add('hidden');
        if (txtCtrl) txtCtrl.classList.remove('hidden');
        if (replaceBtn) replaceBtn.classList.add('hidden');
        if ($('thTextInput')) $('thTextInput').value = l.content || '';
        if ($('thTextFont')) $('thTextFont').value = l.font || 'Barlow Condensed';
        if ($('thTextSize')) $('thTextSize').value = l.size || 64;
        if ($('thTextSizeVal')) $('thTextSizeVal').textContent = `${l.size || 64}px`;
        if ($('thTextColor')) $('thTextColor').value = l.color || '#ffffff';

        const stEnabled = l.strokeEnabled !== false;
        const stWidth = l.strokeWidth != null ? l.strokeWidth : Math.max(5, Math.round((l.size || 64) * 0.12));
        if ($('thTextStrokeEnabled')) $('thTextStrokeEnabled').checked = stEnabled;
        if ($('thTextStrokeWidth')) $('thTextStrokeWidth').value = stWidth;
        if ($('thTextStrokeVal')) $('thTextStrokeVal').textContent = `${stWidth}px`;
        if ($('thTextStrokeColor')) $('thTextStrokeColor').value = l.strokeColor || '#000000';
    } else {
        if (imgCtrl) imgCtrl.classList.remove('hidden');
        if (txtCtrl) txtCtrl.classList.add('hidden');
        if (replaceBtn) replaceBtn.classList.remove('hidden');

        const perkBox = $('thPerkControls');
        if (perkBox) {
            if (l.type === 'perk') {
                perkBox.classList.remove('hidden');
                const fEn = l.showFrame !== false;
                const iEn = l.showIcon !== false;
                const icPct = Math.round((l.iconScale != null ? l.iconScale : 1) * 100);
                if ($('thPerkFrameEnabled')) $('thPerkFrameEnabled').checked = fEn;
                if ($('thPerkIconEnabled')) $('thPerkIconEnabled').checked = iEn;
                if ($('thPerkIconScale')) $('thPerkIconScale').value = icPct;
                if ($('thPerkIconScaleVal')) $('thPerkIconScaleVal').textContent = `${icPct}%`;
            } else {
                perkBox.classList.add('hidden');
            }
        }        

        const scalePct = Math.round((l.scale || 1) * 100);
        if ($('thScaleRange')) {
            if (scalePct > 1000) $('thScaleRange').max = String(scalePct);
            $('thScaleRange').value = scalePct;
        }
        if ($('thScaleVal')) $('thScaleVal').textContent = `${scalePct}%`;

        const rotDeg = Math.round(l.rot || 0);
        if ($('thRotRange')) $('thRotRange').value = rotDeg;
        if ($('thRotVal')) $('thRotVal').textContent = `${rotDeg}°`;

        const flipBtn = $('thFlipBtn');
        if (flipBtn) flipBtn.classList.toggle('bd-btn-primary', !!l.flipX);

        const cp = l.crop || { t: 0, r: 0, b: 0, l: 0 };
        ['T', 'B', 'L', 'R'].forEach(side => {
            const val = cp[side.toLowerCase()] || 0;
            if ($('thCrop' + side)) $('thCrop' + side).value = val;
            if ($('thCrop' + side + 'Val')) $('thCrop' + side + 'Val').textContent = `${val}%`;
        });
    }
}

function updateSelectedLayerProps() {
    const l = getSelectedThumbLayer();
    if (!l) return;
    l.visible = $('thLayerVisible') ? $('thLayerVisible').checked : true;
    const opPct = $('thOpacityRange') ? (parseInt($('thOpacityRange').value, 10) || 0) : 100;
    l.opacity = Math.max(0, Math.min(1, opPct / 100));
    if ($('thOpacityVal')) $('thOpacityVal').textContent = `${opPct}%`;    

    if (l.type === 'text') {
        l.content = $('thTextInput') ? $('thTextInput').value : '';
        l.label = l.content.trim().slice(0, 14) || 'Texto';
        l.size = parseInt($('thTextSize').value, 10) || 64;
        l.color = $('thTextColor').value || '#ffffff';
        if ($('thTextSizeVal')) $('thTextSizeVal').textContent = `${l.size}px`;
        l.font = $('thTextFont') ? $('thTextFont').value : 'Barlow Condensed';
        ensureGoogleFontLoaded(l.font).then(() => renderThumbCanvas());     
        l.strokeEnabled = $('thTextStrokeEnabled') ? $('thTextStrokeEnabled').checked : true;
        l.strokeWidth = $('thTextStrokeWidth') ? (parseInt($('thTextStrokeWidth').value, 10) || 8) : 8;
        l.strokeColor = $('thTextStrokeColor') ? $('thTextStrokeColor').value : '#000000';
        if ($('thTextStrokeVal')) $('thTextStrokeVal').textContent = `${l.strokeWidth}px`;        
    } else {
        const pct = parseInt($('thScaleRange').value, 10) || 100;
        const rot = parseInt($('thRotRange').value, 10) || 0;
        l.scale = pct / 100;
        l.rot = rot;
        if ($('thScaleVal')) $('thScaleVal').textContent = `${pct}%`;
        if ($('thRotVal')) $('thRotVal').textContent = `${rot}°`;
        
        l.crop = {
            t: parseInt($('thCropT')?.value, 10) || 0,
            b: parseInt($('thCropB')?.value, 10) || 0,
            l: parseInt($('thCropL')?.value, 10) || 0,
            r: parseInt($('thCropR')?.value, 10) || 0
        };
        ['T', 'B', 'L', 'R'].forEach(side => {
            if ($('thCrop' + side + 'Val')) $('thCrop' + side + 'Val').textContent = `${l.crop[side.toLowerCase()]}%`;
        });

        if (l.type === 'perk') {
            l.showFrame = $('thPerkFrameEnabled') ? $('thPerkFrameEnabled').checked : true;
            l.showIcon = $('thPerkIconEnabled') ? $('thPerkIconEnabled').checked : true;
            const icPct = $('thPerkIconScale') ? (parseInt($('thPerkIconScale').value, 10) || 100) : 100;
            l.iconScale = Math.max(0.3, Math.min(1.5, icPct / 100));
            if ($('thPerkIconScaleVal')) $('thPerkIconScaleVal').textContent = `${icPct}%`;
        }
    }

    renderThumbLayerList();
    renderThumbCanvas();
}

function addThumbTextLayer() {
    const newTxt = {
        id: uidThumb('text'),
        type: 'text',
        label: 'Texto',
        visible: true,
        content: 'NOVO TEXTO',
        x: 0.5,
        y: 0.82,
        size: thumbRatio === '9:16' ? 76 : 64,
        font: 'Barlow Condensed',
        color: '#ffffff',
        strokeEnabled: true,
        strokeColor: '#000000',
        strokeWidth: 8,
        opacity: 1
    };
    thumbState.items.push(newTxt);
    selectThumbLayer(newTxt.id);
    pushThumbHistory();
}

function addThumbCustomImageLayer(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        const newImg = {
            id: uidThumb('img'),
            type: 'image',
            label: file.name.slice(0, 14),
            visible: true,
            x: 0.5,
            y: 0.5,
            scale: 1.0,
            rot: 0,
            opacity: 1,
            src: reader.result
        };
        thumbState.items.push(newImg);
        selectThumbLayer(newImg.id);
        showToast(_L('Imagem adicionada!', 'Image added!', "¡Imagen añadida!"), 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
}

function addThumbPickedCharacter() {
    const sel = $('thPickChar');
    if (!sel || !sel.value) return;
    const found = getAllThumbCharacters().find(c => c.id === sel.value);
    if (!found) return;
    const offset = (thumbState.items.filter(i => i.type === 'char').length % 4) * 0.08;
    const newChar = {
        id: uidThumb('char'),
        type: 'char',
        label: nm(found),
        visible: true,
        x: Math.min(0.85, 0.35 + offset),
        y: 0.55,
        scale: 1.0,
        rot: 0,
        opacity: 1,
        src: getFirstAvailableSrc(entryImgs(found))
    };
    thumbState.items.push(newChar);
    selectThumbLayer(newChar.id);
    pushThumbHistory();
}

function addThumbPickedPerk() {
    const sel = $('thPickPerk0');
    if (!sel || !sel.value) return;
    const found = getAllThumbPerks().find(p => p.id === sel.value);
    if (!found) return;
    const offset = (thumbState.items.filter(i => i.type === 'perk').length % 5) * 0.07;
    const newPerk = {
        id: uidThumb('perk'),
        type: 'perk',
        label: nm(found),
        visible: true,
        x: Math.min(0.85, 0.25 + offset),
        y: 0.40,
        scale: 1.0,
        rot: 0,
        opacity: 1,
        src: getFirstAvailableSrc(entryImgs(found)),
        showFrame: true,
        showIcon: true,
        iconScale: 1.0        
    };
    thumbState.items.push(newPerk);
    selectThumbLayer(newPerk.id);
    pushThumbHistory();
}

function moveThumbLayerOrder(dir) {
    if (selectedThumbId === 'bg') return;
    const idx = thumbState.items.findIndex(i => i.id === selectedThumbId);
    if (idx < 0) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= thumbState.items.length) return;
    const [item] = thumbState.items.splice(idx, 1);
    thumbState.items.splice(targetIdx, 0, item);
    renderThumbLayerList();
    renderThumbCanvas();
    pushThumbHistory()
}

function removeSelectedThumbLayer() {
    if (selectedThumbId === 'bg') {
        thumbState.bg.src = '';
        renderThumbCanvas();
        return;
    }
    thumbState.items = thumbState.items.filter(i => i.id !== selectedThumbId);
    selectedThumbId = thumbState.items.length ? thumbState.items[thumbState.items.length - 1].id : 'bg';
    renderThumbLayerList();
    syncThumbControlsToSelected();
    renderThumbCanvas();
    pushThumbHistory();
    
}

function clearAllThumbLayers() {
    thumbState.items = [];
    selectedThumbId = 'bg';
    renderThumbLayerList();
    syncThumbControlsToSelected();
    renderThumbCanvas();
    pushThumbHistory();
}

function handleThumbCustomImage(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        const l = getSelectedThumbLayer();
        if (!l || l.type === 'text') return;
        l.src = reader.result;
        l.visible = true;
        thumbImgCache.delete(reader.result);
        renderThumbCanvas();
        showToast(_L('Imagem atualizada!', 'Image updated!', "¡Imagen actualizada!"), 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
}

function saveThumbProjectFile() {
    const payload = { version: 2, savedAt: new Date().toISOString(), ratio: thumbRatio, state: thumbState };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dbd-thumb-projeto-${thumbRatio.replace(':', 'x')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(_L('Projeto salvo (.json)!', 'Project saved (.json)!', "¡Proyecto guardado (.json)!"), 'success');
}

function openThumbProjectFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        try {
            const parsed = JSON.parse(reader.result);
            if (!parsed || !parsed.state || !Array.isArray(parsed.state.items)) throw new Error('inválido');
            thumbState = parsed.state;
            setThumbRatio(parsed.ratio === '9:16' ? '9:16' : '16:9');
            selectedThumbId = thumbState.items.length ? thumbState.items[0].id : 'bg';
            renderThumbLayerList();
            syncThumbControlsToSelected();
            renderThumbCanvas();
            showToast(_L('Projeto carregado!', 'Project loaded!', "¡Proyecto abierto!"), 'success');
        } catch (err) {
            showToast(_L('Arquivo de projeto inválido.', 'Invalid project file.', "Archivo de proyecto no válido."), 'error');
        }
    };
    reader.readAsText(file);
    e.target.value = '';
}

function drawThumbSelectionHandles(g, w, h, color = '#00e5ff') {
    g.save();
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    g.strokeStyle = color;
    g.lineWidth = 2.5;
    g.strokeRect(-w / 2, -h / 2, w, h);

    // Linha e bolinha de rotação no topo
    const rotY = -h / 2 - 32;
    g.beginPath();
    g.moveTo(0, -h / 2);
    g.lineTo(0, rotY);
    g.stroke();

    const drawDot = (x, y, fill) => {
        g.beginPath();
        g.arc(x, y, 8, 0, Math.PI * 2);
        g.fillStyle = fill;
        g.fill();
        g.strokeStyle = '#0b0c0f';
        g.lineWidth = 2;
        g.stroke();
    };

    drawDot(0, rotY, '#facc15'); // Bolinha amarela = Rotacionar
    [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]].forEach(([cx, cy]) => {
        drawDot(cx, cy, '#ffffff'); // Bolinhas brancas = Redimensionar
    });
    g.restore();
}

async function renderThumbCanvas() {
    thumbSelectedBox = null;
    const canvas = $('thumbCanvas');
    if (!canvas) return;
    const g = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;

    const frameImg = await loadThumbImageElement(getFirstAvailableSrc(imgPaths('perk_purple.png')));
    const bgImg = await loadThumbImageElement(thumbState.bg.src);
    const itemImgs = await Promise.all(thumbState.items.map(it => it.type === 'text' ? Promise.resolve(null) : loadThumbImageElement(it.src)));

    // Garante que as fontes usadas nos textos já estejam carregadas antes de desenhar
    const activeFonts = [...new Set(
        thumbState.items
            .filter(it => it && it.type === 'text' && it.visible !== false && it.content && it.content.trim())
            .map(it => it.font || 'Barlow Condensed')
    )];
    if (activeFonts.length && typeof ensureGoogleFontLoaded === 'function') {
        await Promise.all(activeFonts.map(f => ensureGoogleFontLoaded(f)));
    }

    g.clearRect(0, 0, W, H);
    const bgGrad = g.createRadialGradient(W * 0.5, H * 0.4, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    bgGrad.addColorStop(0, '#2b1218');
    bgGrad.addColorStop(0.55, '#121018');
    bgGrad.addColorStop(1, '#07080b');
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, W, H);

    // Fundo
    const bgL = thumbState.bg;
    if (bgL.visible && bgImg) {
        g.save();
        g.translate(bgL.x * W, bgL.y * H);
        g.rotate(((bgL.rot || 0) * Math.PI) / 180);
        g.scale((bgL.scale || 1) * (bgL.flipX ? -1 : 1), bgL.scale || 1);
        g.globalAlpha = bgL.opacity != null ? bgL.opacity : 0.45;
        const cpBg = bgL.crop || { t: 0, r: 0, b: 0, l: 0 };
        if (cpBg.t || cpBg.r || cpBg.b || cpBg.l) {
            const cx0 = -W / 2 + (W * cpBg.l) / 100;
            const cy0 = -H / 2 + (H * cpBg.t) / 100;
            const cw = Math.max(4, W * (1 - (cpBg.l + cpBg.r) / 100));
            const ch = Math.max(4, H * (1 - (cpBg.t + cpBg.b) / 100));
            g.beginPath();
            g.rect(cx0, cy0, cw, ch);
            g.clip();
        }
        g.drawImage(bgImg, -W / 2, -H / 2, W, H);
        g.restore();
    }

    const basePerkSize = Math.min(W, H) * 0.24;

    thumbState.items.forEach((l, idx) => {
        if (l.visible === false) return;
        const im = itemImgs[idx];
        const px = l.x * W, py = l.y * H;
        const layerAlpha = l.opacity != null ? Math.max(0, Math.min(1, l.opacity)) : 1;

        if (l.type === 'text') {
            if (!l.content || !l.content.trim()) return;
            const fontSize = l.size || 64;
            const fontFamily = l.font || 'Barlow Condensed';
            const useStroke = l.strokeEnabled !== false;
            const strokeColor = l.strokeColor || '#000000';
            const strokeWidth = l.strokeWidth != null ? l.strokeWidth : Math.max(5, Math.round(fontSize * 0.12));

            g.save();
            g.globalAlpha = layerAlpha;
            g.font = `800 ${fontSize}px "${fontFamily}", "Barlow Condensed", sans-serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            const textStr = l.content.trim().toUpperCase();

            g.shadowColor = 'rgba(0, 0, 0, 0.85)';
            g.shadowBlur = 18;

            if (useStroke && strokeWidth > 0) {
                g.lineJoin = 'round';
                g.lineWidth = strokeWidth;
                g.strokeStyle = strokeColor;
                g.strokeText(textStr, px, py);
            }

            g.shadowBlur = useStroke ? 0 : 14;
            g.fillStyle = l.color || '#ffffff';
            g.fillText(textStr, px, py);

            if (selectedThumbId === l.id) {
                const w = g.measureText(textStr).width + 24;
                const h = fontSize + 14;
                thumbSelectedBox = { cx: px, cy: py, w, h, rot: 0 };
                g.translate(px, py);
                drawThumbSelectionHandles(g, w, h, '#00e5ff');
            }
            g.restore();
            return;
        }

        if (l.type === 'perk') {
            const size = basePerkSize * (l.scale || 1);
            const cp = l.crop || { t: 0, r: 0, b: 0, l: 0 };
            const showFrame = l.showFrame !== false;
            const showIcon = l.showIcon !== false;
            const iconScale = l.iconScale != null ? l.iconScale : 1;

            g.save();
            g.globalAlpha = layerAlpha;
            g.translate(px, py);
            g.rotate(((l.rot || 0) * Math.PI) / 180);
            g.shadowColor = 'rgba(0, 0, 0, 0.75)';
            g.shadowBlur = 24;
            g.save();
            if (cp.t || cp.r || cp.b || cp.l) {
                const cx0 = -size / 2 + (size * cp.l) / 100;
                const cy0 = -size / 2 + (size * cp.t) / 100;
                const cw = Math.max(4, size * (1 - (cp.l + cp.r) / 100));
                const ch = Math.max(4, size * (1 - (cp.t + cp.b) / 100));
                g.beginPath();
                g.rect(cx0, cy0, cw, ch);
                g.clip();
            }
            if (l.flipX) g.scale(-1, 1);
            if (showFrame && frameImg) g.drawImage(frameImg, -size / 2, -size / 2, size, size);
            if (showIcon && im) {
                const inner = size * 0.96 * iconScale;
                drawContain(g, im, -inner / 2, -inner / 2, inner, inner);
            }
            g.restore();
            if (selectedThumbId === l.id) {
                thumbSelectedBox = { cx: px, cy: py, w: size, h: size, rot: l.rot || 0 };
                drawThumbSelectionHandles(g, size, size, '#00e5ff');
            }
            g.restore();
            return;
        }

        // char ou image própria
        if (!im) return;
        const boxH = H * (l.type === 'char' ? 0.72 : 0.45) * (l.scale || 1);
        const aspect = im.width && im.height ? (im.width / im.height) : 0.75;
        const boxW = boxH * aspect;
        const cp = l.crop || { t: 0, r: 0, b: 0, l: 0 };
        g.save();
        g.globalAlpha = layerAlpha;
        g.translate(px, py);
        g.rotate(((l.rot || 0) * Math.PI) / 180);
        g.shadowColor = 'rgba(0, 0, 0, 0.85)';
        g.shadowBlur = 28;
        g.save();
        if (cp.t || cp.r || cp.b || cp.l) {
            const cx0 = -boxW / 2 + (boxW * cp.l) / 100;
            const cy0 = -boxH / 2 + (boxH * cp.t) / 100;
            const cw = Math.max(4, boxW * (1 - (cp.l + cp.r) / 100));
            const ch = Math.max(4, boxH * (1 - (cp.t + cp.b) / 100));
            g.beginPath();
            g.rect(cx0, cy0, cw, ch);
            g.clip();
        }
        if (l.flipX) g.scale(-1, 1);
        drawContain(g, im, -boxW / 2, -boxH / 2, boxW, boxH);
        g.restore();
        if (selectedThumbId === l.id) {
            thumbSelectedBox = { cx: px, cy: py, w: boxW, h: boxH, rot: l.rot || 0 };
            drawThumbSelectionHandles(g, boxW, boxH, l.type === 'char' ? '#d4a34a' : '#00e5ff');
        }
        g.restore();
    });
}

function exportThumbPng() {
    const canvas = $('thumbCanvas');
    if (!canvas) return;
    const prevSelected = selectedThumbId;
    selectedThumbId = '';
    renderThumbCanvas().then(() => {
        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `dbd-thumb-${thumbRatio.replace(':', 'x')}-${Date.now()}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        selectedThumbId = prevSelected;
        renderThumbCanvas();
        showToast(_L('Thumbnail PNG baixada!', 'PNG thumbnail downloaded!', "¡Miniatura PNG descargada!"), 'success');
    });
}

function initThumbmakerEvents() {
    initThumbDropzone();

    const canvas = $('thumbCanvas');
    if (!canvas || canvas.dataset.bound) return;
    canvas.dataset.bound = '1';

    const toNorm = e => {
        const rect = canvas.getBoundingClientRect();
        return {
            nx: Math.max(0.03, Math.min(0.97, (e.clientX - rect.left) / rect.width)),
            ny: Math.max(0.03, Math.min(0.97, (e.clientY - rect.top) / rect.height))
        };
    };

    const toCanvasPx = e => {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((e.clientX - rect.left) / rect.width) * canvas.width,
            y: ((e.clientY - rect.top) / rect.height) * canvas.height
        };
    };

    const hitHandle = ptPx => {
        if (!thumbSelectedBox) return null;
        const { cx, cy, w, h, rot } = thumbSelectedBox;
        const rad = (-rot * Math.PI) / 180;
        const dx = ptPx.x - cx, dy = ptPx.y - cy;
        const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
        const ly = dx * Math.sin(rad) + dy * Math.cos(rad);

        if (Math.hypot(lx, ly - (-h / 2 - 32)) <= 18) return 'rotate';
        const corners = [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]];
        if (corners.some(([hx, hy]) => Math.hypot(lx - hx, ly - hy) <= 18)) return 'scale';
        return null;
    };

    canvas.addEventListener('pointerdown', e => {
        const pt = toNorm(e);
        const ptPx = toCanvasPx(e);
        const handleMode = hitHandle(ptPx);
        const cur = getSelectedThumbLayer();

        if (handleMode && cur) {
            const dist0 = Math.max(10, Math.hypot(ptPx.x - thumbSelectedBox.cx, ptPx.y - thumbSelectedBox.cy));
            thumbDragging = {
                mode: handleMode,
                id: cur.id,
                cx: thumbSelectedBox.cx,
                cy: thumbSelectedBox.cy,
                dist0,
                scale0: cur.scale || 1,
                size0: cur.size || 64
            };
            canvas.setPointerCapture(e.pointerId);
            return;
        }

        // Seleciona a camada mais próxima do clique (de cima para baixo)
        let hit = null;
        for (let i = thumbState.items.length - 1; i >= 0; i--) {
            const it = thumbState.items[i];
            if (it.visible === false) continue;
            const dx = Math.abs(pt.nx - it.x);
            const dy = Math.abs(pt.ny - it.y);
            if (dx <= 0.16 && dy <= 0.16) {
                hit = it;
                break;
            }
        }
        if (hit) {
            selectedThumbId = hit.id;
            renderThumbLayerList();
            syncThumbControlsToSelected();
        }
        const target = getSelectedThumbLayer();
        if (!target) return;
        thumbDragging = {
            mode: 'move',
            id: target.id,
            offsetX: target.x - pt.nx,
            offsetY: target.y - pt.ny
        };
        canvas.setPointerCapture(e.pointerId);
        renderThumbCanvas();
    });

    canvas.addEventListener('pointermove', e => {
        if (!thumbDragging) return;
        const target = thumbDragging.id === 'bg'
            ? thumbState.bg
            : thumbState.items.find(i => i.id === thumbDragging.id);
        if (!target) return;

        if (thumbDragging.mode === 'move') {
            const pt = toNorm(e);
            target.x = Math.max(0.03, Math.min(0.97, pt.nx + thumbDragging.offsetX));
            target.y = Math.max(0.03, Math.min(0.97, pt.ny + thumbDragging.offsetY));
        } else if (thumbDragging.mode === 'rotate' && target.type !== 'text') {
            const ptPx = toCanvasPx(e);
            const deg = Math.atan2(ptPx.y - thumbDragging.cy, ptPx.x - thumbDragging.cx) * (180 / Math.PI) + 90;
            target.rot = Math.round(deg);
            syncThumbControlsToSelected();
        } else if (thumbDragging.mode === 'scale') {
            const ptPx = toCanvasPx(e);
            const dist = Math.max(10, Math.hypot(ptPx.x - thumbDragging.cx, ptPx.y - thumbDragging.cy));
            const ratio = dist / thumbDragging.dist0;
            if (target.type === 'text') {
                target.size = Math.max(20, Math.min(160, Math.round(thumbDragging.size0 * ratio)));
            } else {
                target.scale = Math.max(0.2, Math.min(10, thumbDragging.scale0 * ratio));
            }
            syncThumbControlsToSelected();
        }
        renderThumbCanvas();
    });

    canvas.addEventListener('pointerup', () => {
        if (thumbDragging) {
            thumbDragging = null;
            pushThumbHistory();
        }
    });

    if (!window._thumbKeysBound) {
        window._thumbKeysBound = true;
        document.addEventListener('keydown', e => {
            if (currentTab !== 'thumb') return;
            const tag = (e.target && e.target.tagName) || '';
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                e.shiftKey ? redoThumb() : undoThumb();
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                redoThumb();
            }
        });
    }
}

function syncThumbTextControls() {
    syncThumbControlsToSelected();
}

function getAllThumbCharacters() {
    const survs = (initialData.survivors || []).map(c => ({ ...c, _roleLabel: 'SURV' }));
    const kills = (initialData.killers || []).map(c => ({ ...c, _roleLabel: 'KILL' }));
    const customChars = (customEntries || [])
        .filter(e => e.category === 'character')
        .map(c => ({ ...c, _roleLabel: (c.role === 'killer' ? 'KILL' : 'SURV') }));
    return [...survs, ...kills, ...customChars];
}

function getAllThumbPerks() {
    const survP = (initialData.survivorPerks || []).map(p => ({ ...p, _roleLabel: 'SURV' }));
    const killP = (initialData.killerPerks || []).map(p => ({ ...p, _roleLabel: 'KILL' }));
    const customP = (customEntries || [])
        .filter(e => e.category === 'perk')
        .map(p => ({ ...p, _roleLabel: (p.role === 'killer' ? 'KILL' : 'SURV') }));
    return [...survP, ...killP, ...customP];
}

function populateThumbSelectors() {
    const charSel = $('thPickChar');
    const perkSel = $('thPickPerk0');
    if (!charSel || !perkSel) return;

    const allChars = getAllThumbCharacters();
    const allPerks = getAllThumbPerks();

    const prevChar = charSel.value;
    charSel.innerHTML =
        `<option value="">${_L('— Escolher personagem —', '— Choose character —', "— Elige un personaje —")}</option>` +
        allChars.map(c => `<option value="${esc(c.id)}">[${c._roleLabel}] ${esc(nm(c))}</option>`).join('');
    if (prevChar) charSel.value = prevChar;

    const prevPerk = perkSel.value;
    perkSel.innerHTML =
        `<option value="">${_L('— Escolher perk —', '— Choose perk —', "— Elige una habilidad —")}</option>` +
        allPerks.map(p => `<option value="${esc(p.id)}">[${p._roleLabel}] ${esc(nm(p))}</option>`).join('');
    if (prevPerk) perkSel.value = prevPerk;
}

function toggleThumbFlipX() {
    const l = getSelectedThumbLayer();
    if (!l || l.type === 'text') return;
    l.flipX = !l.flipX;
    syncThumbControlsToSelected();
    renderThumbCanvas();
    pushThumbHistory();
}

const thumbLoadedFonts = new Set(['Barlow Condensed', 'Plus Jakarta Sans']);

async function ensureGoogleFontLoaded(fontFamily) {
    const clean = String(fontFamily || 'Barlow Condensed').replace(/['"]/g, '').trim();
    if (!clean) return 'Barlow Condensed';

    if (!thumbLoadedFonts.has(clean)) {
        const linkId = 'gfont_' + slugId(clean);
        if (!document.getElementById(linkId)) {
            const link = document.createElement('link');
            link.id = linkId;
            link.rel = 'stylesheet';
            link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(clean)}:wght@700;800;900&display=swap`;
            document.head.appendChild(link);
        }
        thumbLoadedFonts.add(clean);
    }

    try {
        await document.fonts.load(`800 64px "${clean}"`);
        await document.fonts.ready;
    } catch (e) {}

    return clean;
}

async function handleThumbFontChange() {
    const l = getSelectedThumbLayer();
    if (!l || l.type !== 'text') return;
    const chosen = $('thTextFont') ? $('thTextFont').value : 'Barlow Condensed';
    l.font = chosen;
    await ensureGoogleFontLoaded(chosen);
    renderThumbCanvas();
}

function addThumbImageFile(file, normPos = null) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
        const offset = (thumbState.items.filter(i => i.type === 'image').length % 5) * 0.04;
        const newImg = {
            id: uidThumb('img'),
            type: 'image',
            label: (file.name || 'Imagem').slice(0, 14),
            visible: true,
            x: normPos ? Math.max(0.05, Math.min(0.95, normPos.nx)) : Math.min(0.85, 0.5 + offset),
            y: normPos ? Math.max(0.05, Math.min(0.95, normPos.ny)) : Math.min(0.85, 0.5 + offset),
            scale: 1.0,
            rot: 0,
            flipX: false,
            opacity: 1,
            src: reader.result
        };
        thumbState.items.push(newImg);
        thumbImgCache.delete(reader.result);
        selectThumbLayer(newImg.id);
        showToast(
            _L(`"${file.name}" adicionada ao canvas!`, `"${file.name}" added to canvas!`, `«${file.name}» se añadió al lienzo.`),
            'success'
        );
    };
    reader.readAsDataURL(file);
}

function handleThumbDroppedFiles(fileList, normPos = null) {
    if (!fileList || !fileList.length) return;
    Array.from(fileList).forEach((file, i) => {
        const shifted = normPos
            ? { nx: normPos.nx + i * 0.03, ny: normPos.ny + i * 0.03 }
            : null;
        addThumbImageFile(file, shifted);
    });
}

function initThumbDropzone() {
    const dropEl = $('thDropZone');
    const canvas = $('thumbCanvas');

    const bindZone = (el, getPosFromEvent) => {
        if (!el || el.dataset.dropBound) return;
        el.dataset.dropBound = '1';

        ['dragenter', 'dragover'].forEach(evName => {
            el.addEventListener(evName, e => {
                if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
                e.preventDefault();
                e.stopPropagation();
                el.classList.add('border-dbd-cyan', 'bg-neutral-900');
            });
        });

        ['dragleave', 'drop'].forEach(evName => {
            el.addEventListener(evName, e => {
                if (evName === 'drop' && e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                el.classList.remove('border-dbd-cyan', 'bg-neutral-900');
            });
        });

        el.addEventListener('drop', e => {
            const files = e.dataTransfer && e.dataTransfer.files;
            if (!files || !files.length) return;
            e.preventDefault();
            e.stopPropagation();
            const pos = getPosFromEvent ? getPosFromEvent(e) : null;
            handleThumbDroppedFiles(files, pos);
        });
    };

    bindZone(dropEl, null);
    bindZone(canvas, e => {
        const rect = canvas.getBoundingClientRect();
        return {
            nx: (e.clientX - rect.left) / rect.width,
            ny: (e.clientY - rect.top) / rect.height
        };
    });
}

let thumbHistory = [];
let thumbHistoryIdx = -1;
let thumbSelectedBox = null; // guarda { cx, cy, w, h, rot } da camada selecionada

function pushThumbHistory() {
    const snap = JSON.stringify(thumbState);
    if (thumbHistory[thumbHistoryIdx] === snap) return;
    thumbHistory = thumbHistory.slice(0, thumbHistoryIdx + 1);
    thumbHistory.push(snap);
    if (thumbHistory.length > 40) thumbHistory.shift();
    thumbHistoryIdx = thumbHistory.length - 1;
    updateThumbHistoryButtons();
}

function updateThumbHistoryButtons() {
    if ($('thBtnUndo')) $('thBtnUndo').disabled = thumbHistoryIdx <= 0;
    if ($('thBtnRedo')) $('thBtnRedo').disabled = thumbHistoryIdx >= thumbHistory.length - 1;
}

function undoThumb() {
    if (thumbHistoryIdx <= 0) return;
    thumbHistoryIdx--;
    thumbState = JSON.parse(thumbHistory[thumbHistoryIdx]);
    if (!getSelectedThumbLayer()) selectedThumbId = 'bg';
    renderThumbLayerList();
    syncThumbControlsToSelected();
    renderThumbCanvas();
    updateThumbHistoryButtons();
}

function redoThumb() {
    if (thumbHistoryIdx >= thumbHistory.length - 1) return;
    thumbHistoryIdx++;
    thumbState = JSON.parse(thumbHistory[thumbHistoryIdx]);
    if (!getSelectedThumbLayer()) selectedThumbId = 'bg';
    renderThumbLayerList();
    syncThumbControlsToSelected();
    renderThumbCanvas();
    updateThumbHistoryButtons();
}

function resetThumbCrop() {
    const l = getSelectedThumbLayer();
    if (!l || l.type === 'text') return;
    l.crop = { t: 0, r: 0, b: 0, l: 0 };
    syncThumbControlsToSelected();
    renderThumbCanvas();
    pushThumbHistory();
}
