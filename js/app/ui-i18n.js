// Interface languages, labels and the language switch.

const languageCodes = { pt: 'pt-BR', en: 'en', es: 'es' };
let currentLang = localStorage.getItem('dbd_lang');
if (!Object.hasOwn(languageCodes, currentLang)) currentLang = 'pt';

const i18n = {
    pt: {
        subtitle: "Gerador Inteligente de Loadouts para Dead by Daylight",
        navRandomizer: "Modo Roleta",
        navFeatured: "Builds Destaque",
        navBuilder: "Criar Build",
        navPool: "Acervo",
        navRolls: "Roletas",
        navViewer: "Visualizador",
        navBuilds: "Builds",
        poolCharactersLabel: "Personagens",
        poolPerksLabel: "Perks",
        poolCloseLabel: "Fechar",
        lblPoolTitle: "Acervo do sorteio",
        btnSelectAll: "Ativar todos",
        btnDeselectAll: "Desativar todos",
        navPerks: "Todos os Perks",
        navAddons: "Add-ons",
        agTitle: "Add-ons",
        agKillerLabel: "Assassinos",
        agSurvivorLabel: "Sobreviventes",
        agSearchLabel: "Buscar grupo ou add-on",
        pgTitle: "Todos os Perks",
        pgSub: "Todos os perks do jogo dentro da moldura roxa, separados por lado.",
        navSaved: "Builds Salvas",
        navAdmin: "Cadastro / Admin",
        lblConfigTitle: "Configurações do Sorteio",
        btnResetFilters: "Resetar Filtros",
        lblRole: "Função / Lado",
        lblIncludeOptions: "Elementos da Roleta",
        optCharacter: "Randomizar Personagem",
        optPerks: "Randomizar Perks (4)",
        optItems: "Item / Poder + Addons",
        lblSoundEffect: "Efeito Sonoro de Roleta",
        lblSpinBtn: "GIRAR ROLETA",
        lblResultHeader: "Resultado do Loadout",
        btnSaveBuild: "Salvar Build",
        btnExportBuild: "Exportar",
        lblPerksHeader: "Vantagens (Perks Equipadas)",
        lblItemTitle: "Item / Poder",
        txtTip: "Abra o Acervo para desativar personagens ou perks.",
        txtSavedBuildsTitle: "Builds Salvas",
        txtSavedBuildsSub: "Sua coleção de combinações favoritas armazenadas localmente.",
        btnExportJson: "Exportar JSON",
        btnImportJson: "Importar Build",
        txtAdminTitle: "Painel de Cadastros & Repositório",
        txtAdminSub: "Cadastre novos personagens, vantagens ou itens e baixe o banco JSON atualizado para commit no repositório.",
        btnExportDatabase: "Baixar JSON do Repositório",
        txtAdminFormTitle: "Cadastrar Novo Elemento",
        btnAddSubmit: "Cadastrar Elemento",
        txtCustomEntriesTitle: "Itens Cadastrados Localmente",
        lblImportTitle: "Importar Build Compartilhada",
        lblImportDesc: "Cole o código JSON da build gerada pelo aplicativo abaixo:",
        // Builds Destaque
        fTitle: "Builds Destaque",
        fSub: "Builds recomendadas e selecionadas. Filtre por tipo, veja na roleta ou salve na sua coleção.",
        fLblType: "Tipo de build",
        fLblRole: "Lado",
        fLblSearch: "Buscar",
        // Construtor
        bldTitle: "Criar Build Manual",
        bldSub: "Escolha o personagem, as 4 perks e o item/poder. Depois salve na sua coleção.",
        bldLblChar: "Personagem",
        bldLblItem: "Item",
        bldLblPower: "Poder (definido pelo personagem)",
        bldLblAddon1: "Add-on 1",
        bldLblAddon2: "Add-on 2",
        bldLblName: "Nome da build (opcional)",
        bldBtnSave: "Salvar Build",
        bldBtnShow: "Ver na Roleta",
        bldBtnClear: "Limpar",
        bldPreviewTitle: "Pré-visualização",
        // Curador
        lblCurator: "Modo curador: gerar JSON de Builds Destaque",
        lblCuratorHint: "Monte a build acima, preencha os dados abaixo e adicione ao rascunho. Quando terminar, baixe o JSON e suba para a pasta json/ do seu servidor/GitHub.",
        fLblName: "Nome da build",
        fLblTypeInput: "Tipo",
        fLblSource: "Fonte (de onde tirou)",
        fLblUrl: "Link da fonte (opcional)",
        fBtnAdd: "Adicionar ao rascunho",
        fLblIncludeServer: "Incluir builds já publicadas no arquivo",
        fBtnDownload: "Baixar builds-destaque.json",
        fBtnCopy: "Copiar JSON",
        fBtnClearDrafts: "Limpar rascunho",
        // Novos recursos
        btnShareImage: "Imagem",
        histTitle: "Histórico de Sorteios",
        histClear: "Limpar histórico",
        btnSavePool: "Salvar acervo",
        btnClearPool: "Limpar salvo",
        obsTitle: "Overlay para OBS",
        obsHint: "Adicione cada link como \"Fonte de Navegador\" no OBS. Cada vez que a página carrega (ou você atualiza a fonte), sai uma build nova. Survivor e Killer são independentes. Clicar na página ou apertar R também sorteia de novo.",
        obsLblSurv: "Link Survivor",
        obsLblKill: "Link Killer",
        obsOptSpin: "Animação de roleta",
        obsOptNames: "Mostrar nomes",
        obsLblScale: "Tamanho",
        obsLblLayout: "Layout",
        obsLblAuto: "Sortear sozinho a cada (s, 0 = não)",
        imgTitle: "Imagem da Build",
        imgBtnDownload: "Baixar PNG",
        imgBtnCopy: "Copiar imagem",
        // Roleta temática
        tagTitle: "Filtrar por tags",
        tagClear: "Limpar tags",
        tagModeAny: "Qualquer tag",
        tagModeAll: "Todas as tags",
        optPtb: "Incluir PTB",      
        navSquad: "Modo Squad",
        squadTitle: "Modo Squad",
        squadSub: "Sortear os 4 survivors de uma vez · Cada jogador do grupo recebe personagem, perks e item, com opção de evitar perks repetidos entre eles.",
        lblSquadUniquePerks: "Evitar perks repetidos entre jogadores",
        lblSpinSquad: "SORTEAR SQUAD",
        lblSaveSquad: "Salvar Squad",
        lblShareSquadImage: "Imagem",
        navDaily: "Desafios Diários",
        btnDailySurvToRoulette: "Ver Survivor na Roleta",
        btnDailyKillToRoulette: "Ver Killer na Roleta",
        dailyChallengesTitle: "5 Desafios de Hoje",
        dailyPoolBadge: "100 desafios · 5 por dia", 
        navThumb: "Thumbmaker",
    },
    en: {
        subtitle: "Dead by Daylight Streamer Loadout Generator",
        navRandomizer: "Randomization Mode",
        navFeatured: "Featured Builds",
        navBuilder: "Create Build",
        navPool: "Pool",
        navRolls: "Roulette",
        navViewer: "Viewer",
        navBuilds: "Builds",
        poolCharactersLabel: "Characters",
        poolPerksLabel: "Perks",
        poolCloseLabel: "Close",
        lblPoolTitle: "Roulette pool",
        btnSelectAll: "Enable all",
        btnDeselectAll: "Disable all",
        navPerks: "All Perks",
        navAddons: "Add-ons",
        agTitle: "Add-ons",
        agKillerLabel: "Killers",
        agSurvivorLabel: "Survivors",
        agSearchLabel: "Search groups or add-ons",
        pgTitle: "All Perks",
        pgSub: "Every perk in the game inside the purple frame, split by side.",
        navSaved: "Saved Builds",
        navAdmin: "Registration / Admin",
        lblConfigTitle: "Randomizer Settings",
        btnResetFilters: "Reset Filters",
        lblRole: "Role",
        lblIncludeOptions: "Roulette Elements",
        optCharacter: "Randomize Character",
        optPerks: "Randomize Perks (4)",
        optItems: "Item / Power + Addons",
        lblSoundEffect: "Roulette Sound Effect",
        lblSpinBtn: "SPIN ROULETTE",
        lblResultHeader: "Loadout Result",
        btnSaveBuild: "Save Build",
        btnExportBuild: "Export Build",
        lblPerksHeader: "Equipped Perks",
        lblItemTitle: "Item / Power",
        txtTip: "Open the pool to disable characters or perks.",
        txtSavedBuildsTitle: "Saved Builds",
        txtSavedBuildsSub: "Your collection of favorite loadouts stored locally.",
        btnExportJson: "Export JSON",
        btnImportJson: "Import Build",
        txtAdminTitle: "Registration & Repo Manager",
        txtAdminSub: "Register new perks/items and download updated database JSON for GitHub repo.",
        btnExportDatabase: "Download Repo JSON",
        txtAdminFormTitle: "Register New Entry",
        btnAddSubmit: "Register Entry",
        txtCustomEntriesTitle: "Locally Registered Entries",
        lblImportTitle: "Import Shared Build",
        lblImportDesc: "Paste the build JSON code generated by the app below:",
        fTitle: "Featured Builds",
        fSub: "Recommended, hand-picked builds. Filter by type, view in the roulette or save to your collection.",
        fLblType: "Build type",
        fLblRole: "Role",
        fLblSearch: "Search",
        bldTitle: "Create Manual Build",
        bldSub: "Pick the character, 4 perks and item/power. Then save it to your collection.",
        bldLblChar: "Character",
        bldLblItem: "Item",
        bldLblPower: "Power (set by the character)",
        bldLblAddon1: "Add-on 1",
        bldLblAddon2: "Add-on 2",
        bldLblName: "Build name (optional)",
        bldBtnSave: "Save Build",
        bldBtnShow: "View in Roulette",
        bldBtnClear: "Clear",
        bldPreviewTitle: "Preview",
        lblCurator: "Curator mode: generate Featured Builds JSON",
        lblCuratorHint: "Build it above, fill in the data below and add it to the draft. When done, download the JSON and upload it to the json/ folder of your server/GitHub.",
        fLblName: "Build name",
        fLblTypeInput: "Type",
        fLblSource: "Source (where it came from)",
        fLblUrl: "Source link (optional)",
        fBtnAdd: "Add to draft",
        fLblIncludeServer: "Include already published builds in the file",
        fBtnDownload: "Download builds-destaque.json",
        fBtnCopy: "Copy JSON",
        fBtnClearDrafts: "Clear draft",
        btnShareImage: "Image",
        histTitle: "Roll History",
        histClear: "Clear history",
        btnSavePool: "Save pool",
        btnClearPool: "Clear saved",
        obsTitle: "OBS Overlay",
        obsHint: "Add each link as a \"Browser Source\" in OBS. Every time the page loads (or you refresh the source) a new build is rolled. Survivor and Killer are independent. Clicking the page or pressing R also rerolls.",
        obsLblSurv: "Survivor link",
        obsLblKill: "Killer link",
        obsOptSpin: "Roulette animation",
        obsOptNames: "Show names",
        obsLblScale: "Size",
        obsLblLayout: "Layout",
        obsLblAuto: "Auto-roll every (s, 0 = off)",
        imgTitle: "Build Image",
        imgBtnDownload: "Download PNG",
        imgBtnCopy: "Copy image",
        // Themed roulette
        tagTitle: "Filter by tags",
        tagClear: "Clear tags",
        tagModeAny: "Any tag",
        tagModeAll: "All tags",
        optPtb: "Include PTB",       
        navSquad: "Squad Mode",
        squadTitle: "Squad Mode",
        squadSub: "Roll all 4 survivors at once · Each squad member gets a character, perks, and item, with an option to avoid duplicate perks across players.",
        lblSquadUniquePerks: "Avoid duplicate perks between players",
        lblSpinSquad: "ROLL SQUAD", 
        lblSaveSquad: "Save Squad",
        lblShareSquadImage: "Image",
        navDaily: "Daily Challenges",
        btnDailySurvToRoulette: "View Survivor in Roulette",
        btnDailyKillToRoulette: "View Killer in Roulette",
        dailyChallengesTitle: "Today's 5 Challenges",
        dailyPoolBadge: "100 challenges · 5 per day",    
        navThumb: "Thumbmaker",
    },
    es: {
        subtitle: "Generador de configuraciones de Dead by Daylight para streamers",
        navRandomizer: "Ruleta",
        navFeatured: "Configuraciones destacadas",
        navBuilder: "Crear configuración",
        navPool: "Selección",
        navRolls: "Ruletas",
        navViewer: "Visor",
        navBuilds: "Configuraciones",
        poolCharactersLabel: "Personajes",
        poolPerksLabel: "Habilidades",
        poolCloseLabel: "Cerrar",
        lblPoolTitle: "Selección del sorteo",
        btnSelectAll: "Activar todos",
        btnDeselectAll: "Desactivar todos",
        navPerks: "Todas las habilidades",
        navAddons: "Accesorios",
        agTitle: "Accesorios",
        agKillerLabel: "Asesinos",
        agSurvivorLabel: "Supervivientes",
        agSearchLabel: "Buscar grupo o accesorio",
        pgTitle: "Todas las habilidades",
        pgSub: "Explora las habilidades del juego por rol.",
        navSaved: "Configuraciones guardadas",
        navAdmin: "Registro y administración",
        lblConfigTitle: "Ajustes de la ruleta",
        btnResetFilters: "Restablecer filtros",
        lblRole: "Rol",
        lblIncludeOptions: "Elementos de la ruleta",
        optCharacter: "Sortear personaje",
        optPerks: "Sortear habilidades (4)",
        optItems: "Objeto / Poder y accesorios",
        lblSoundEffect: "Sonido de la ruleta",
        lblSpinBtn: "GIRAR LA RULETA",
        lblResultHeader: "Resultado del sorteo",
        btnSaveBuild: "Guardar configuración",
        btnExportBuild: "Exportar configuración",
        lblPerksHeader: "Habilidades equipadas",
        lblItemTitle: "Objeto / Poder",
        txtTip: "Abre la selección para desactivar personajes o habilidades.",
        txtSavedBuildsTitle: "Configuraciones guardadas",
        txtSavedBuildsSub: "Tus configuraciones favoritas guardadas en este navegador.",
        btnExportJson: "Exportar JSON",
        btnImportJson: "Importar configuración",
        txtAdminTitle: "Registro y gestión del repositorio",
        txtAdminSub: "Registra habilidades y objetos y descarga la base JSON para GitHub.",
        btnExportDatabase: "Descargar JSON del repositorio",
        txtAdminFormTitle: "Registrar elemento",
        btnAddSubmit: "Registrar",
        txtCustomEntriesTitle: "Elementos registrados en este navegador",
        lblImportTitle: "Importar configuración compartida",
        lblImportDesc: "Pega el JSON de la configuración exportada.",
        fTitle: "Configuraciones destacadas",
        fSub: "Filtra las configuraciones recomendadas, míralas en la ruleta o guárdalas.",
        fLblType: "Tipo de configuración",
        fLblRole: "Rol",
        fLblSearch: "Buscar",
        bldTitle: "Crear configuración manual",
        bldSub: "Elige personaje, cuatro habilidades y un objeto o poder. Después guarda la configuración.",
        bldLblChar: "Personaje",
        bldLblItem: "Objeto",
        bldLblPower: "Poder del personaje",
        bldLblAddon1: "Accesorio 1",
        bldLblAddon2: "Accesorio 2",
        bldLblName: "Nombre de la configuración (opcional)",
        bldBtnSave: "Guardar configuración",
        bldBtnShow: "Ver en la ruleta",
        bldBtnClear: "Limpiar",
        bldPreviewTitle: "Vista previa",
        lblCurator: "Modo de edición de configuraciones destacadas",
        lblCuratorHint: "Crea la configuración, añade sus datos al borrador y descarga el JSON para subirlo a la carpeta json/ de tu servidor.",
        fLblName: "Nombre de la configuración",
        fLblTypeInput: "Tipo",
        fLblSource: "Fuente",
        fLblUrl: "Enlace de la fuente (opcional)",
        fBtnAdd: "Añadir al borrador",
        fLblIncludeServer: "Incluir configuraciones ya publicadas",
        fBtnDownload: "Descargar builds-destaque.json",
        fBtnCopy: "Copiar JSON",
        fBtnClearDrafts: "Limpiar borrador",
        btnShareImage: "Imagen",
        histTitle: "Historial de sorteos",
        histClear: "Limpiar historial",
        btnSavePool: "Guardar selección",
        btnClearPool: "Borrar selección guardada",
        obsTitle: "Overlay de OBS",
        obsHint: "Añade cada enlace como fuente de navegador en OBS. Al cargar la página se sortea otra configuración. Haz clic o pulsa R para volver a sortear.",
        obsLblSurv: "Enlace de superviviente",
        obsLblKill: "Enlace de asesino",
        obsOptSpin: "Animación de la ruleta",
        obsOptNames: "Mostrar nombres",
        obsLblScale: "Tamaño",
        obsLblLayout: "Diseño",
        obsLblAuto: "Sorteo automático cada (s, 0 = desactivado)",
        imgTitle: "Imagen de la configuración",
        imgBtnDownload: "Descargar PNG",
        imgBtnCopy: "Copiar imagen",
        tagTitle: "Filtrar por etiquetas",
        tagClear: "Limpiar etiquetas",
        tagModeAny: "Cualquier etiqueta",
        tagModeAll: "Todas las etiquetas",
        optPtb: "Incluir PTB",
        navSquad: "Modo escuadrón",
        squadTitle: "Modo escuadrón",
        squadSub: "Sortea cuatro supervivientes con personaje, habilidades y objeto. Puedes evitar repetir habilidades entre jugadores.",
        lblSquadUniquePerks: "Evitar habilidades duplicadas entre jugadores",
        lblSpinSquad: "SORTEAR ESCUADRÓN",
        lblSaveSquad: "Guardar escuadrón",
        lblShareSquadImage: "Imagen",
        navDaily: "Desafíos diarios",
        btnDailySurvToRoulette: "Ver superviviente en la ruleta",
        btnDailyKillToRoulette: "Ver asesino en la ruleta",
        dailyChallengesTitle: "Los 5 desafíos de hoy",
        dailyPoolBadge: "100 desafíos · 5 al día",
        navThumb: "Editor de miniaturas",
    }
};

function setLanguage(lang) {
    if (!Object.hasOwn(languageCodes, lang)) return;
    currentLang = lang;
    localStorage.setItem('dbd_lang', lang);
    document.documentElement.lang = languageCodes[lang];
    updateLanguageUI();
    applyA11yLabels();
    updateRerollUI();
    renderPool();
    renderSavedBuilds();
    renderFeatured();
    renderFeaturedDrafts();
    renderHistory();
    populateBuilder();
    populateThumbSelectors();
    renderPerkGallery();
    if (currentTab === 'addons') renderAddonGallery();
    renderDailyTab();
    renderSquad(isSquadSpinning);
    renderSquadHistory();
    if (currentRollResult) renderResultDisplay(currentRollResult);
    updateObsLinks();
    renderThumbLayerList();
    syncThumbControlsToSelected();
    if (typeof window.refreshThumbAssetsLang === 'function') window.refreshThumbAssetsLang();
}

// ====== Tradução da aba Thumbmaker (HTML estático em PT) ======
const TH_I18N_EN = {
    'Exemplo Estilo Card': 'Card Style Example',
    'Puxar Build Atual': 'Pull Current Build',
    'Salvar Projeto (.json)': 'Save Project (.json)',
    'Abrir Projeto': 'Open Project',
    'BAIXAR PNG': 'DOWNLOAD PNG',
    'Clique e arraste qualquer elemento no canvas': 'Click and drag any element on the canvas',
    'Adicionar à Thumbnail': 'Add to Thumbnail',
    '+ Texto': '+ Text',
    '+ Imagem Própria': '+ Own Image',
    'Arraste imagens aqui ou clique': 'Drag images here or click',
    'PNG, JPG, WEBP · adiciona direto no canvas': 'PNG, JPG, WEBP · adds straight to the canvas',
    'Biblioteca de Assets': 'Asset Library',
    'Perks · Personagens · Itens · Addons · Efeitos · Modelos': 'Perks · Characters · Items · Add-ons · Effects · Models',
    'Camadas (': 'Layers (',
    'Limpar tudo': 'Clear all',
    'Nenhuma camada': 'No layer',
    'Tamanho (': 'Size (',
    'Rotação (': 'Rotation (',
    'Espelhar Imagem': 'Flip Image',
    'Recorte (Crop)': 'Crop',
    'Resetar': 'Reset',
    'Topo (': 'Top (',
    'Baixo (': 'Bottom (',
    'Esquerda (': 'Left (',
    'Direita (': 'Right (',
    'Camadas do Perk': 'Perk Layers',
    'Fundo roxo': 'Purple background',
    'Imagem da frente': 'Front image',
    'Tamanho da frente (': 'Front size (',
    'Opacidade (': 'Opacity (',
    'Fonte (Google Fonts)': 'Font (Google Fonts)',
    'Barlow Condensed (Padrão)': 'Barlow Condensed (Default)',
    'Anton (Impacto / Capa)': 'Anton (Impact / Cover)',
    'Bebas Neue (Condensada Alta)': 'Bebas Neue (Tall Condensed)',
    'Oswald (Forte / Clean)': 'Oswald (Strong / Clean)',
    'Montserrat (Moderna / Grossa)': 'Montserrat (Modern / Bold)',
    'Fonte (': 'Font (',
    'Cor': 'Color',
    'Borda do texto': 'Text outline',
    'Com borda': 'With outline',
    'Espessura (': 'Thickness (',
    'Cor da borda': 'Outline color',
    'Visível': 'Visible',
    'Trocar imagem': 'Replace image',
    'Desfazer (Ctrl+Z)': 'Undo (Ctrl+Z)',
    'Refazer (Ctrl+Y)': 'Redo (Ctrl+Y)',
    'Enviar para trás': 'Send backward',
    'Trazer para frente': 'Bring forward',
    'Remover camada': 'Remove layer',
    'Digite o texto...': 'Type the text...'
};
const TH_I18N_ES = {
    "Exemplo Estilo Card": "Ejemplo de tarjeta",
    "Puxar Build Atual": "Usar configuración actual",
    "Salvar Projeto (.json)": "Guardar proyecto (.json)",
    "Abrir Projeto": "Abrir proyecto",
    "BAIXAR PNG": "DESCARGAR PNG",
    "Clique e arraste qualquer elemento no canvas": "Haz clic y arrastra cualquier elemento del lienzo",
    "Adicionar à Thumbnail": "Añadir a la miniatura",
    "+ Texto": "+ Texto",
    "+ Imagem Própria": "+ Imagen propia",
    "Arraste imagens aqui ou clique": "Arrastra imágenes aquí o haz clic",
    "PNG, JPG, WEBP · adiciona direto no canvas": "PNG, JPG, WEBP · se añade directamente al lienzo",
    "Biblioteca de Assets": "Biblioteca de recursos",
    "Perks · Personagens · Itens · Addons · Efeitos · Modelos": "Habilidades · Personajes · Objetos · Accesorios · Efectos · Modelos",
    "Camadas (": "Capas (",
    "Limpar tudo": "Borrar todo",
    "Nenhuma camada": "Sin capa",
    "Tamanho (": "Tamaño (",
    "Rotação (": "Rotación (",
    "Espelhar Imagem": "Voltear imagen",
    "Recorte (Crop)": "Recorte",
    "Resetar": "Restablecer",
    "Topo (": "Superior (",
    "Baixo (": "Inferior (",
    "Esquerda (": "Izquierda (",
    "Direita (": "Derecha (",
    "Camadas do Perk": "Capas de la habilidad",
    "Fundo roxo": "Fondo morado",
    "Imagem da frente": "Imagen frontal",
    "Tamanho da frente (": "Tamaño frontal (",
    "Opacidade (": "Opacidad (",
    "Fonte (Google Fonts)": "Fuente (Google Fonts)",
    "Barlow Condensed (Padrão)": "Barlow Condensed (predeterminada)",
    "Anton (Impacto / Capa)": "Anton (impacto / portada)",
    "Bebas Neue (Condensada Alta)": "Bebas Neue (alta y condensada)",
    "Oswald (Forte / Clean)": "Oswald (fuerte / limpia)",
    "Montserrat (Moderna / Grossa)": "Montserrat (moderna / gruesa)",
    "Fonte (": "Fuente (",
    "Cor": "Color",
    "Borda do texto": "Contorno del texto",
    "Com borda": "Con contorno",
    "Espessura (": "Grosor (",
    "Cor da borda": "Color del contorno",
    "Visível": "Visible",
    "Trocar imagem": "Cambiar imagen",
    "Desfazer (Ctrl+Z)": "Deshacer (Ctrl+Z)",
    "Refazer (Ctrl+Y)": "Rehacer (Ctrl+Y)",
    "Enviar para trás": "Enviar atrás",
    "Trazer para frente": "Traer al frente",
    "Remover camada": "Eliminar capa",
    "Digite o texto...": "Escribe el texto..."
};
const TH_LAYER_LABEL_EN = { 'Fundo': 'Background', 'Texto': 'Text', 'Imagem': 'Image' };
const thLayerLabel = l => {
    const lb = (l && (l.label || l.type)) || '';
    return _L(lb, TH_LAYER_LABEL_EN[lb] || lb, ({ Fundo: 'Fondo', Texto: 'Texto', Imagem: 'Imagen' })[lb] || lb);
};
const thTextOrig = new WeakMap();

function applyThumbI18n() {
    const root = document.getElementById('tabThumb');
    if (!root) return;
    const translate = pt => _L(pt, TH_I18N_EN[pt], TH_I18N_ES[pt]);

    // textos
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) {
        let orig = thTextOrig.get(n);
        if (orig === undefined) {
            const k = n.nodeValue.trim();
            if (!k || !Object.prototype.hasOwnProperty.call(TH_I18N_EN, k)) continue;
            orig = n.nodeValue;
            thTextOrig.set(n, orig);
        }
        const k = orig.trim();
        const val = translate(k);
        const lead = orig.match(/^\s*/)[0], trail = orig.match(/\s*$/)[0];
        n.nodeValue = lead + val + trail;
    }

    // atributos title / placeholder
    root.querySelectorAll('[title],[placeholder]').forEach(el => {
        ['title', 'placeholder'].forEach(attr => {
            const store = 'thPt' + attr;
            if (!el.hasAttribute(attr) && el.dataset[store] === undefined) return;
            if (el.dataset[store] === undefined) {
                const v = el.getAttribute(attr);
                if (!Object.prototype.hasOwnProperty.call(TH_I18N_EN, v)) return;
                el.dataset[store] = v;
            }
            const pt = el.dataset[store];
            el.setAttribute(attr, translate(pt));
        });
    });
}

function updateLanguageUI() {
    const t = i18n[currentLang];
    for (let key in t) {
        const el = document.getElementById(key);
        if (el) el.innerText = t[key];
    }

    for (const lang of ['pt', 'en', 'es']) {
        const button = document.getElementById('lang' + lang[0].toUpperCase() + lang[1] + 'Btn');
        const active = currentLang === lang;
        button.className = 'px-2.5 py-1 rounded font-bold ' + (active ? 'bg-dbd-red text-white' : 'text-neutral-400 hover:text-white');
        button.setAttribute('aria-pressed', String(active));
    }
    const placeholders = {
        inputSearch: ['Buscar...', 'Search...', 'Buscar...'],
        agSearch: ['Buscar grupo ou add-on', 'Search groups or add-ons', 'Buscar grupo o accesorio'],
        pgSearch: ['Nome ou descrição...', 'Name or description...', 'Nombre o descripción...'],
        featuredSearch: ['Nome, perk, fonte...', 'Name, perk, source...', 'Nombre, habilidad, fuente...'],
        bldPerk0: ['Digite para buscar...', 'Type to search...', 'Escribe para buscar...'],
        bldPerk1: ['Digite para buscar...', 'Type to search...', 'Escribe para buscar...'],
        bldPerk2: ['Digite para buscar...', 'Type to search...', 'Escribe para buscar...'],
        bldPerk3: ['Digite para buscar...', 'Type to search...', 'Escribe para buscar...']
    };
    for (const [id, labels] of Object.entries(placeholders)) {
        const field = $(id);
        if (field) field.placeholder = _L(...labels);
        if (field && id === 'inputSearch') field.setAttribute('aria-label', field.placeholder);
    }
    applyThumbI18n();
}

function _L(pt, en, es = en) { return currentLang === 'pt' ? pt : currentLang === 'es' ? es : en; }
