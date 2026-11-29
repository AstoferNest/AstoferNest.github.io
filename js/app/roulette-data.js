/* Catalog compatibility for the current records and pre-migration exports. */
(function (root, factory) {
    const data = factory();
    if (typeof module === 'object' && module.exports) module.exports = data;
    else root.RouletteData = data;
})(globalThis, function () {
    'use strict';

    function addonPairs(item) {
        if (Array.isArray(item.addons)) {
            return item.addons.map(addon => ({
                id: addon.id,
                pt: addon.nome_original,
                en: addon.nomes_anteriores?.en || addon.traducoes?.en?.nome || addon.nome_original,
                es: addon.traducoes?.es?.nome,
                rel: addon.imagem,
                legacySlug: addon.slug_legado,
                translations: addon.traducoes
            }));
        }
        return (item.complementos || []).map((pt, i) => ({
            pt,
            en: item.complementos_en?.[i] || pt,
            es: item.complementos_es?.[i],
            translations: item.complementos_traducoes?.[i]?.traducoes
        }));
    }

    function killerItemKey(killerItems, id, name) {
        const key = (name || '').toLowerCase().trim();
        if (id && killerItems[key]?.[0]?.character_id !== id) {
            const stableKey = Object.keys(killerItems).find(entry => killerItems[entry]?.[0]?.character_id === id);
            if (stableKey !== undefined) return stableKey;
        }
        return key;
    }

    return { addonPairs, killerItemKey };
});

