/* Pont entre la bulle Dalila (site AFI) et cette carte, affichée dans un cadre à côté de la conversation.
 *
 * - Seules les origines de <meta name="dalila-parents"> peuvent piloter la carte (le serveur autorise les mêmes
 *   dans frame-ancestors) ; tout autre message est ignoré.
 * - Un seul ordre : « montrer » une zone et, si donnés, des lots (identifiants entiers). La carte fait exactement ce
 *   que ferait un visiteur : le bouton de la zone (mêmes fonctions de map-app.js), puis le lot ouvert et centré.
 * - Réponse à la bulle : la carte est prête, ou l'ordre n'a pas pu être suivi (zone absente de la carte, lot non
 *   dessiné). Aucune donnée n'est renvoyée, seulement l'état.
 * - Carte ouverte en grand (bouton « agrandir » de la bulle, nouvel onglet) : le même ordre arrive dans l'ancre de
 *   l'adresse, `#dalila=zone=…&lots=…&focus=…` (jamais envoyée au serveur). Il ne fait que montrer des lots : un
 *   lien venu d'ailleurs ne peut rien faire de plus qu'un visiteur qui clique.
 */
(function () {
  'use strict';
  const entier = (x) => Number.isInteger(x) && x > 0 && x < 1e12;
  const seule = window.parent === window;
  const meta = document.querySelector('meta[name="dalila-parents"]');
  const PARENTS = (meta ? meta.content : '').split(/\s+/).filter(o => /^https?:\/\/[A-Za-z0-9.:\[\]-]+$/.test(o));
  if (!seule && !PARENTS.length) return;
  let parent = null;                                          // origine du premier ordre accepté

  const repondre = (etat) => {
    if (seule) return;
    for (const o of parent ? [parent] : PARENTS) window.parent.postMessage(Object.assign({type: 'dalila-carte:etat'}, etat), o);
  };

  // Ordre lu dans l'ancre `#dalila=zone=931899&lots=7079,7080&focus=7079` (carte ouverte en grand)
  function ordreDeLAncre() {
    const m = /^#dalila=(.+)$/.exec(location.hash || '');
    if (!m) return null;
    const p = new URLSearchParams(decodeURIComponent(m[1]));
    const nombre = (s) => (/^\d{1,11}$/.test(s || '') ? Number(s) : null);
    const zone = nombre(p.get('zone'));
    if (!entier(zone)) return null;
    const lots = (p.get('lots') || '').split(',').map(nombre).filter(entier).slice(0, 10);
    return {zone_id: zone, lot_ids: lots, focus: nombre(p.get('focus'))};
  }
  const surligne = [];

  function attendre(condition, delaiMs) {
    return new Promise(resolve => {
      const debut = Date.now();
      (function essai() {
        if (condition()) return resolve(true);
        if (Date.now() - debut > delaiMs) return resolve(false);
        setTimeout(essai, 150);
      })();
    });
  }

  async function montrer(ordre) {
    const zone = list_zones[String(ordre.zone_id)] || list_zones[ordre.zone_id];
    if (!zone || !zone.ZONE_LAT || !zone.ZONE_LONG) return repondre({ok: false, raison: 'zone_absente', zone_id: ordre.zone_id});
    // Le bouton « Voir plus » de la zone, tel que map-app.js le construit (classe nopopup : le lot est ouvert ici)
    const a = $('<a class="btn_marker_zone nopopup" href="#" hidden></a>').attr({
      'data-zoneid': zone.ZONE_ID, 'data-lat': zone.ZONE_LAT, 'data-long': zone.ZONE_LONG,
      'data-zonename': `${zone.ZONE_NAME_FR} [${zone.ZONE_ID}]`, 'data-zonegvt': zone.GVT_LIB_FR,
      'data-zoneprix': zone.ZONE_PRIX, 'data-zonenbrlots': zone.nbr_lots});
    $('body').append(a);
    for (const l of surligne.splice(0)) { try { l.setStyle({weight: 1}); } catch (e) { /* calque retiré */ } }
    a.trigger('click');
    a.remove();
    const lots = (ordre.lot_ids || []).filter(entier).slice(0, 10);
    if (!lots.length) return repondre({ok: true, zone_id: ordre.zone_id});
    const focus = entier(ordre.focus) ? ordre.focus : lots[0];
    const dessine = await attendre(() => layers_lots[focus], 8000);
    for (const id of lots) {
      const l = layers_lots[id];
      if (l && l.setStyle) { l.setStyle({weight: 4, color: '#ac420f'}); surligne.push(l); }
    }
    if (!dessine) return repondre({ok: false, raison: 'lot_non_dessine', zone_id: ordre.zone_id, lot_id: focus});
    const couche = layers_lots[focus];
    map.setView(couche.getBounds().getCenter(), 18, {animate: true});
    couche.openPopup();
    repondre({ok: true, zone_id: ordre.zone_id, lot_id: focus});
  }

  const prete = () => attendre(() => typeof map !== 'undefined' && map && typeof list_zones === 'object', 15000);
  if (seule) {
    const ordre = ordreDeLAncre();
    if (ordre) prete().then(ok => ok && montrer(ordre).catch(() => {}));
    return;
  }

  window.addEventListener('message', ev => {
    if (!PARENTS.includes(ev.origin) || ev.source !== window.parent) return;
    const o = ev.data;
    if (!o || typeof o !== 'object' || o.type !== 'dalila-carte:montrer' || !entier(o.zone_id)) return;
    if (o.lot_ids !== undefined && !Array.isArray(o.lot_ids)) return;
    parent = ev.origin;
    montrer(o).catch(() => repondre({ok: false, raison: 'erreur', zone_id: o.zone_id}));
  });
  // Prête quand la carte est construite (map-app.js crée `map` au chargement)
  prete().then(ok => repondre({pret: ok}));
})();
