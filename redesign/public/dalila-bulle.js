/* Bulle Dalila : l'assistante de l'AFI, branchée sur l'API de Dalila (<meta name="dalila-api">).
 * - visiteur sans compte, ou promoteur connecté (e-mail + mot de passe) qui retrouve ses conversations ;
 * - les réponses viennent des outils de Dalila (données AFI), jamais inventées ;
 * - le texte reçu n'est jamais inséré comme du HTML : les balises [[LOT]], [[ZONE]], [[CHOIX]], [[PDF]] et les liens
 *   deviennent des éléments construits un par un.
 */
(() => {
  'use strict';
  const meta = document.querySelector('meta[name="dalila-api"]');
  if (!meta || !/^https?:\/\//.test(meta.content)) return;
  const API = meta.content.replace(/\/+$/, '');
  const ORIGINE_API = new URL(API).origin;
  // Carte interactive des lots (la même que le site), pilotée par Dalila à côté de la conversation
  const metaCarte = document.querySelector('meta[name="carte-afi"]');
  const CARTE_URL = metaCarte && /^https?:\/\//.test(metaCarte.content) ? metaCarte.content : null;
  const ORIGINE_CARTE = CARTE_URL ? new URL(CARTE_URL).origin : null;
  // Mascotte (tête et épaules), servie par l'API de Dalila : fichier de l'AFI, jamais dans Git.
  const AVATAR = ORIGINE_API + '/afi/dalila-avatar.png';

  const T = {
    fr: {ouvrir: 'Discuter avec Dalila', fermer: 'Fermer', titre: 'Dalila', sousTitre: 'Assistante de l’AFI',
      bienvenue: 'Bonjour, je suis Dalila, l’assistante de l’Agence Foncière Industrielle. Je peux vous aider à trouver un terrain, comprendre une démarche ou préparer votre demande. Écrivez dans votre langue.',
      placeholder: 'Votre question…', envoyer: 'Envoyer', attente: 'Dalila thinking…',
      historique: 'Mes conversations', nouvelle: 'Nouvelle conversation', compte: 'Mon compte', retour: 'Retour',
      aucune: 'Aucune conversation pour l’instant.', supprimer: 'Supprimer', confirmerSuppr: 'Supprimer définitivement cette conversation ?',
      sources: 'Sources', aConfirmer: 'À confirmer auprès de l’AFI', masquees: 'Vos données personnelles ont été retirées de ce message. Saisissez-les seulement sur la page du formulaire.',
      connexion: 'Se connecter', inscription: 'Créer un compte', email: 'Adresse e-mail', mdp: 'Mot de passe', mdpAide: '10 caractères au moins',
      nom: 'Nom (facultatif)', accepte: 'J’accepte :', deconnexion: 'Se déconnecter', connecteComme: 'Connecté :',
      visiteur: 'Sans compte, vos conversations sont gardées {j} jours sur ce navigateur. Avec un compte, vous les retrouvez partout, jusqu’à ce que vous les supprimiez. L’AFI peut les lire, et en faire préparer par l’IA une fiche de synthèse présentée comme une estimation.',
      compteCree: 'Compte créé. Vos conversations de ce navigateur sont dans votre compte.', bienvenueCompte: 'Vous êtes connecté.',
      formulaire: 'Ouvrir le formulaire prérempli', etude: 'Ouvrir l’étude de mon projet (PDF)', compteur: '{n}/500',
      mesDemandes: 'Mes demandes', aucuneDemande: 'Aucune demande envoyée. Depuis la page d’un formulaire préparé par Dalila, « Envoyer à l’AFI » la dépose ici quand vous êtes connecté.', envoyee: 'Envoyée', consultee: 'Consultée par l’AFI', depotNonOfficiel: 'Ce n’est pas le dépôt officiel : déposez aussi le formulaire signé à l’AFI.',
      memoireTitre: 'Ce que Dalila retient de moi', memoireNote: 'Texte exact relu par Dalila au début d’une nouvelle conversation. Supprimer une conversation la retire de ce résumé.', memoireVide: 'Rien pour l’instant : vos prochaines conversations apparaîtront ici.',
      nouvelAccord: 'Nouvelles conditions', nouvelAccordNote: 'Dalila peut maintenant se souvenir de vos conversations précédentes. Elle ne le fait qu’après votre accord :', accepterAccord: 'J’accepte',
      carteTitre: 'Carte des lots AFI', carteNote: 'La carte du site, placée par Dalila sur les lots dont vous parlez.', carteVoir: 'Voir sur la carte', carteFermer: 'Fermer la carte', carteGrand: 'Ouvrir la carte en grand',
      carteZoneAbsente: 'Cette zone n’apparaît pas sur la carte publique.', carteLotAbsent: 'Ce lot n’est pas dessiné sur la carte : sa zone est affichée.',
      utile: 'Réponse utile', pasUtile: 'Réponse pas utile', merciAvis: 'Merci pour votre avis.', avisRetire: 'Avis retiré.',
      avisQuestion: 'Qu’est-ce qui n’allait pas ?', avisCommentaire: 'Commentaire (facultatif)', avisEnvoyer: 'Envoyer',
      raisons: {pas_compris: 'Pas compris ma question', information_fausse: 'Information fausse', incomplete: 'Incomplète', autre: 'Autre'},
      carteEnvoyer: 'Envoyer mes réponses', carteVide: 'Répondez à au moins une question.', carteTrop: 'Réponses trop longues ({n}/500 caractères) : raccourcissez-les.',
      micro: 'Parler', microStop: 'Arrêter et transcrire', ecoute: 'Je vous écoute… cliquez à nouveau pour arrêter.', transcription: 'Transcription…',
      microAccord: 'Votre voix est envoyée à Dalila seulement pour être transcrite, puis effacée : rien n’est enregistré. Le texte reconnu s’affiche dans le champ ; vous le relisez avant de l’envoyer.', microOk: 'J’ai compris, parler',
      microRefuse: 'Micro refusé ou absent : autorisez-le dans votre navigateur.', rienEntendu: 'Je n’ai rien entendu. Réessayez.',
      lire: 'Écouter la réponse', arreter: 'Arrêter la lecture',
      erreurs: {trop_de_messages: 'Trop de messages en peu de temps. Réessayez dans quelques minutes.', voix_indisponible: 'La voix est momentanément indisponible : écrivez votre question.', audio_trop_long: 'Message vocal trop long.', audio_invalide: 'Audio illisible. Réessayez.', delai_depasse: 'La réponse a pris trop de temps. Réessayez.',
        modele_indisponible: 'Dalila est momentanément indisponible. Réessayez plus tard.', identifiants_invalides: 'E-mail ou mot de passe incorrect.',
        email_deja_inscrit: 'Un compte existe déjà avec cet e-mail : connectez-vous.', email_invalide: 'Adresse e-mail invalide.',
        trop_de_tentatives: 'Trop de tentatives. Réessayez dans quelques minutes.', accord_requis: 'Merci d’accepter les conditions.',
        reseau: 'Connexion impossible avec Dalila. Vérifiez votre réseau.', defaut: 'Une erreur est survenue. Réessayez.'}},
    en: {ouvrir: 'Chat with Dalila', fermer: 'Close', titre: 'Dalila', sousTitre: 'AFI assistant',
      bienvenue: 'Hello, I am Dalila, the assistant of the Industrial Land Agency. I can help you find land, understand a procedure or prepare your application. Write in your own language.',
      placeholder: 'Your question…', envoyer: 'Send', attente: 'Dalila thinking…',
      historique: 'My conversations', nouvelle: 'New conversation', compte: 'My account', retour: 'Back',
      aucune: 'No conversations yet.', supprimer: 'Delete', confirmerSuppr: 'Permanently delete this conversation?',
      sources: 'Sources', aConfirmer: 'To be confirmed with AFI', masquees: 'Your personal data was removed from this message. Enter it only on the form page.',
      connexion: 'Sign in', inscription: 'Create an account', email: 'E-mail address', mdp: 'Password', mdpAide: 'At least 10 characters',
      nom: 'Name (optional)', accepte: 'I agree:', deconnexion: 'Sign out', connecteComme: 'Signed in:',
      visiteur: 'Without an account, your conversations are kept for {j} days in this browser. With an account, you find them everywhere until you delete them. AFI may read them and have the AI prepare a summary sheet, presented as an estimate.',
      compteCree: 'Account created. Your conversations from this browser are now in your account.', bienvenueCompte: 'You are signed in.',
      formulaire: 'Open the pre-filled form', etude: 'Open my project study (PDF)', compteur: '{n}/500',
      mesDemandes: 'My applications', aucuneDemande: 'No application sent yet. From a form page prepared by Dalila, “Send to AFI” files it here when you are signed in.', envoyee: 'Sent', consultee: 'Viewed by AFI', depotNonOfficiel: 'This is not the official filing: also hand the signed form to AFI.',
      memoireTitre: 'What Dalila remembers about me', memoireNote: 'Exact text Dalila rereads at the start of a new conversation (written in French). Deleting a conversation removes it from this summary.', memoireVide: 'Nothing yet: your next conversations will appear here.',
      nouvelAccord: 'New conditions', nouvelAccordNote: 'Dalila can now remember your previous conversations. She only does so after you agree:', accepterAccord: 'I agree',
      carteTitre: 'AFI plot map', carteNote: 'The site map, placed by Dalila on the plots you are talking about.', carteVoir: 'Show on the map', carteFermer: 'Close the map', carteGrand: 'Open the full map',
      carteZoneAbsente: 'This zone is not on the public map.', carteLotAbsent: 'This plot is not drawn on the map: its zone is shown.',
      utile: 'Helpful answer', pasUtile: 'Not helpful', merciAvis: 'Thank you for your feedback.', avisRetire: 'Feedback removed.',
      avisQuestion: 'What went wrong?', avisCommentaire: 'Comment (optional)', avisEnvoyer: 'Send',
      raisons: {pas_compris: 'Did not understand me', information_fausse: 'Wrong information', incomplete: 'Incomplete', autre: 'Other'},
      carteEnvoyer: 'Send my answers', carteVide: 'Answer at least one question.', carteTrop: 'Answers too long ({n}/500 characters): please shorten them.',
      micro: 'Speak', microStop: 'Stop and transcribe', ecoute: 'Listening… click again to stop.', transcription: 'Transcribing…',
      microAccord: 'Your voice is sent to Dalila only to be transcribed, then deleted: nothing is recorded. The recognised text appears in the box; you read it before sending.', microOk: 'Understood, speak',
      microRefuse: 'Microphone refused or missing: allow it in your browser.', rienEntendu: 'I heard nothing. Try again.',
      lire: 'Listen to the answer', arreter: 'Stop reading',
      erreurs: {trop_de_messages: 'Too many messages. Try again in a few minutes.', voix_indisponible: 'Voice is temporarily unavailable: please type your question.', audio_trop_long: 'Voice message too long.', audio_invalide: 'Unreadable audio. Try again.', delai_depasse: 'The answer took too long. Try again.',
        modele_indisponible: 'Dalila is temporarily unavailable. Try again later.', identifiants_invalides: 'Wrong e-mail or password.',
        email_deja_inscrit: 'An account already exists with this e-mail: sign in.', email_invalide: 'Invalid e-mail address.',
        trop_de_tentatives: 'Too many attempts. Try again in a few minutes.', accord_requis: 'Please accept the conditions.',
        reseau: 'Cannot reach Dalila. Check your network.', defaut: 'Something went wrong. Try again.'}},
    ar: {ouvrir: 'تحدّث مع دليلة', fermer: 'إغلاق', titre: 'دليلة', sousTitre: 'مساعدة الوكالة العقارية الصناعية',
      bienvenue: 'مرحباً، أنا دليلة، مساعدة الوكالة العقارية الصناعية. يمكنني مساعدتك في إيجاد مقسم أو فهم إجراء أو إعداد مطلبك. اكتب بلغتك.',
      placeholder: 'سؤالك…', envoyer: 'إرسال', attente: 'Dalila thinking…',
      historique: 'محادثاتي', nouvelle: 'محادثة جديدة', compte: 'حسابي', retour: 'رجوع',
      aucune: 'لا توجد محادثات بعد.', supprimer: 'حذف', confirmerSuppr: 'حذف هذه المحادثة نهائياً؟',
      sources: 'المصادر', aConfirmer: 'يجب التأكد منه لدى الوكالة', masquees: 'تم حذف بياناتك الشخصية من هذه الرسالة. أدخلها فقط في صفحة الاستمارة.',
      connexion: 'تسجيل الدخول', inscription: 'إنشاء حساب', email: 'البريد الإلكتروني', mdp: 'كلمة المرور', mdpAide: '10 أحرف على الأقل',
      nom: 'الاسم (اختياري)', accepte: 'أوافق:', deconnexion: 'تسجيل الخروج', connecteComme: 'متصل:',
      visiteur: 'بدون حساب، تُحفظ محادثاتك {j} يوماً في هذا المتصفح. مع حساب، تجدها في كل مكان إلى أن تحذفها. يمكن للوكالة الاطلاع عليها وطلب بطاقة ملخصة منها يعدّها الذكاء الاصطناعي وتُقدَّم على أنها تقدير.',
      compteCree: 'تم إنشاء الحساب. محادثاتك في هذا المتصفح أصبحت في حسابك.', bienvenueCompte: 'تم تسجيل دخولك.',
      formulaire: 'فتح الاستمارة المعبأة مسبقاً', etude: 'فتح دراسة مشروعي (PDF)', compteur: '{n}/500',
      mesDemandes: 'مطالبي', aucuneDemande: 'لم تُرسل أي مطلب بعد. من صفحة استمارة أعدّتها دليلة، يودع زر « إرسال إلى الوكالة » المطلب هنا عندما تكون متصلاً.', envoyee: 'مُرسل', consultee: 'اطّلعت عليه الوكالة', depotNonOfficiel: 'هذا ليس الإيداع الرسمي: أودع أيضاً الاستمارة الممضاة لدى الوكالة.',
      memoireTitre: 'ما تتذكّره دليلة عنّي', memoireNote: 'النص نفسه الذي تعيد دليلة قراءته في بداية كل محادثة جديدة (مكتوب بالفرنسية). حذف محادثة يزيلها من هذا الملخص.', memoireVide: 'لا شيء حالياً: ستظهر محادثاتك القادمة هنا.',
      nouvelAccord: 'شروط جديدة', nouvelAccordNote: 'يمكن لدليلة الآن أن تتذكّر محادثاتك السابقة، ولا تفعل ذلك إلا بعد موافقتك:', accepterAccord: 'أوافق',
      carteTitre: 'خريطة مقاسم الوكالة', carteNote: 'خريطة الموقع، تضعها دليلة على المقاسم التي تتحدث عنها.', carteVoir: 'عرض على الخريطة', carteFermer: 'إغلاق الخريطة', carteGrand: 'فتح الخريطة كاملة',
      carteZoneAbsente: 'هذه المنطقة غير ظاهرة على الخريطة العمومية.', carteLotAbsent: 'هذا المقسم غير مرسوم على الخريطة: تظهر منطقته.',
      utile: 'إجابة مفيدة', pasUtile: 'إجابة غير مفيدة', merciAvis: 'شكراً على رأيك.', avisRetire: 'تم سحب الرأي.',
      avisQuestion: 'ما الذي لم يكن مناسباً؟', avisCommentaire: 'تعليق (اختياري)', avisEnvoyer: 'إرسال',
      raisons: {pas_compris: 'لم تفهم سؤالي', information_fausse: 'معلومة خاطئة', incomplete: 'غير كاملة', autre: 'أخرى'},
      carteEnvoyer: 'إرسال إجاباتي', carteVide: 'أجب عن سؤال واحد على الأقل.', carteTrop: 'الإجابات طويلة ({n}/500 حرف): يرجى اختصارها.',
      micro: 'تحدّث', microStop: 'إيقاف وتحويل إلى نص', ecoute: 'أستمع إليك… اضغط مرة أخرى للإيقاف.', transcription: 'جارٍ التحويل إلى نص…',
      microAccord: 'يُرسل صوتك إلى دليلة فقط لتحويله إلى نص ثم يُحذف: لا يُسجَّل شيء. يظهر النص في الخانة وتراجعه قبل إرساله.', microOk: 'فهمت، أتحدّث',
      microRefuse: 'الميكروفون مرفوض أو غير موجود: اسمح به في المتصفح.', rienEntendu: 'لم أسمع شيئاً. أعد المحاولة.',
      lire: 'الاستماع إلى الإجابة', arreter: 'إيقاف القراءة',
      erreurs: {trop_de_messages: 'رسائل كثيرة في وقت قصير. أعد المحاولة بعد دقائق.', voix_indisponible: 'الصوت غير متاح حالياً: اكتب سؤالك.', audio_trop_long: 'الرسالة الصوتية طويلة جداً.', audio_invalide: 'صوت غير مقروء. أعد المحاولة.', delai_depasse: 'استغرقت الإجابة وقتاً طويلاً. أعد المحاولة.',
        modele_indisponible: 'دليلة غير متاحة حالياً. أعد المحاولة لاحقاً.', identifiants_invalides: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
        email_deja_inscrit: 'يوجد حساب بهذا البريد: سجّل الدخول.', email_invalide: 'بريد إلكتروني غير صالح.',
        trop_de_tentatives: 'محاولات كثيرة. أعد المحاولة بعد دقائق.', accord_requis: 'يرجى قبول الشروط.',
        reseau: 'تعذّر الاتصال بدليلة. تحقّق من الشبكة.', defaut: 'حدث خطأ. أعد المحاولة.'}}
  };

  const etat = {ouvert: false, vue: 'chat', conversation: null, compte: null, accord: null, jours: 30, envoi: false, pret: true};
  const langue = () => { const l = document.documentElement.lang; return T[l] ? l : 'fr'; };
  const t = (k, vars = {}) => String(T[langue()][k] ?? T.fr[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '');
  const erreur = code => T[langue()].erreurs[code] || T[langue()].erreurs.defaut;
  const el = (tag, attrs = {}, ...enfants) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    }
    for (const e of enfants.flat()) if (e !== null && e !== undefined && e !== false) n.append(e.nodeType ? e : String(e));
    return n;
  };

  async function appel(chemin, options = {}) {
    let r;
    try {
      r = await fetch(API + chemin, {credentials: 'include', ...options,
        headers: {'Content-Type': 'application/json', 'X-Dalila': '1', ...(options.headers || {})}});
    } catch (e) { throw Object.assign(new Error('reseau'), {code: 'reseau'}); }
    const corps = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error('http'), {code: corps?.detail?.code || 'defaut', statut: r.status});
    return corps;
  }

  /* ---------- liens sûrs ---------- */
  const lienSur = url => {
    if (/^https?:\/\//i.test(url)) return url;
    if (/^\/formulaire\//.test(url)) return ORIGINE_API + url;      // page du formulaire prérempli (API Dalila)
    return null;
  };
  /* Icônes (traits simples, couleur du texte) */
  const TRACES = {plus: 'M12 5v14M5 12h14', liste: 'M4 6h16M4 12h16M4 18h10', personne: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    fermer: 'M6 6l12 12M18 6L6 18', corbeille: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', bulle: 'M4 5h16v11H9l-5 4z', pdf: 'M6 3h9l4 4v14H6zM14 3v5h5',
    pouce: 'M7 10.5v9H4.5v-9zM7 10.5l4-7c1.4 0 2.3 1.2 2 2.5l-.8 3.5h5.3a2 2 0 0 1 2 2.3l-1.2 6.5a2 2 0 0 1-2 1.7H7',
    pouce_bas: 'M7 13.5v-9H4.5v9zM7 13.5l4 7c1.4 0 2.3-1.2 2-2.5l-.8-3.5h5.3a2 2 0 0 0 2-2.3l-1.2-6.5a2 2 0 0 0-2-1.7H7',
    carte: 'M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14', plein: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    micro: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3', stop: 'M7 7h10v10H7z',
    son: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11'};
  const icone = (nom, taille = 20) => {
    const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    for (const [k, v] of Object.entries({width: taille, height: taille, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2',
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false'})) s.setAttribute(k, v);
    p.setAttribute('d', TRACES[nom]); s.append(p); return s;
  };
  /* Mascotte décorative (le nom « Dalila » est toujours écrit à côté) ; image absente : la lettre D la remplace. */
  const avatar = (classe, taille) => {
    const img = el('img', {src: AVATAR, alt: '', class: `dalila-mascotte ${classe}`, width: taille, height: taille, decoding: 'async', draggable: 'false'});
    img.addEventListener('error', () => img.replaceWith(el('span', {class: `dalila-mascotte dalila-mascotte-repli ${classe}`, 'aria-hidden': 'true'}, 'D')), {once: true});
    return img;
  };
  const lien = (href, texte, externe = true) => el('a', {href, target: externe ? '_blank' : null, rel: externe ? 'noopener noreferrer' : null}, texte);

  /* Lot : lien vers sa fiche sur le site, seulement si le site le connaît (le site montre une partie des lots :
     disponibles et aux enchères de sa copie) ; sinon le nom reste en texte, sans lien cassé. */
  const lotsDuSite = new Map();
  function lienLot(id, nom) {
    const a = lien(`#terrain/${id}`, nom, false);
    if (!lotsDuSite.has(id)) lotsDuSite.set(id, fetch(`/api/terrain/${encodeURIComponent(id)}`).then(r => r.ok).catch(() => false));
    lotsDuSite.get(id).then(ok => { if (!ok) a.replaceWith(el('strong', {}, nom)); });
    return a;
  }

  /* Texte de Dalila -> éléments : balises, liens [texte](url), adresses, **gras**, listes. */
  const MOTIF = /\[\[(LOT|ZONE|CHOIX|PDF):([^\]]*)\]\]|\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]+|\/formulaire\/[^\s)]+)\)|(https?:\/\/[^\s<>"')\]]+|\/formulaire\/[^\s<>"')\]]+)|\*\*([^*\n]{1,200})\*\*/g;
  function enLigne(texte, choix) {
    const res = [];
    let dernier = 0;
    for (const m of texte.matchAll(MOTIF)) {
      if (m.index > dernier) res.push(texte.slice(dernier, m.index));
      dernier = m.index + m[0].length;
      if (m[1]) {
        const [type, corps] = [m[1], m[2]];
        if (type === 'CHOIX') { choix.push(corps); continue; }
        if (type === 'PDF') {
          const i = corps.lastIndexOf(':'); const url = i > 0 ? corps.slice(0, i) : corps; const lib = i > 0 ? corps.slice(i + 1) : corps;
          const sur = lienSur(url); res.push(sur ? el('a', {href: sur, target: '_blank', rel: 'noopener noreferrer', class: 'dalila-pdf'}, icone('pdf', 16), lib || 'PDF') : lib); continue;
        }
        const i = corps.indexOf(':'); const id = i > 0 ? corps.slice(0, i) : corps; const nom = i > 0 ? corps.slice(i + 1) : corps;
        if (!/^\d{1,12}$/.test(id)) { res.push(nom); continue; }
        res.push(type === 'LOT' ? lienLot(id, nom) : lien(`#terrains?zone_id=${id}`, nom, false));
      } else if (m[3]) {
        const sur = lienSur(m[4]); res.push(sur ? lien(sur, m[3]) : m[3]);
      } else if (m[5]) {
        const url = m[5].replace(/[.,;:]+$/, ''); const sur = lienSur(url);
        res.push(sur ? lien(sur, /\/formulaire\//.test(url) ? t('formulaire') : /\/etude\?/.test(url) ? t('etude') : url) : url);
        if (url.length < m[5].length) res.push(m[5].slice(url.length));
      } else if (m[6]) res.push(el('strong', {}, enLigne(m[6], choix)));      // balises possibles dans le gras
    }
    if (dernier < texte.length) res.push(texte.slice(dernier));
    return res;
  }
  /* Carte de questions : [[QUESTION:code|type|libellé|choix1;choix2|unité]], posée par le code de Dalila. */
  const TYPES_QUESTION = new Set(['choix', 'choix_multiple', 'texte', 'nombre']);
  function lireQuestion(corps) {
    const p = corps.split('|');
    if (p.length !== 5 || !/^[a-z][a-z0-9_]{1,29}$/.test(p[0]) || !TYPES_QUESTION.has(p[1]) || !p[2].trim()) return null;
    const q = {code: p[0], type: p[1], libelle: p[2].trim(), choix: p[3].split(';').map(c => c.trim()).filter(Boolean), unite: p[4].trim()};
    return (q.type.startsWith('choix') && q.choix.length < 2) ? null : q;
  }
  let numeroCarte = 0;
  function carteQuestions(questions) {
    const n = ++numeroCarte;
    const msg = el('p', {class: 'dalila-erreur', role: 'alert', hidden: true});
    const blocs = questions.map(q => {
      const id = `dalila-c${n}-${q.code}`;
      if (q.type.startsWith('choix')) {
        const type = q.type === 'choix' ? 'radio' : 'checkbox';
        return el('fieldset', {class: 'dalila-q'}, el('legend', {dir: 'auto'}, q.libelle),
          el('div', {class: 'dalila-options'}, q.choix.map((c, i) => el('label', {class: 'dalila-option', dir: 'auto'},
            el('input', {type, name: id, value: c, id: `${id}-${i}`}), el('span', {}, c)))));
      }
      const champ = q.type === 'nombre'
        ? el('input', {type: 'text', id, inputmode: 'decimal', maxlength: '15', pattern: '[0-9٠-٩ .,]*', autocomplete: 'off'})
        : el('input', {type: 'text', id, maxlength: '150', dir: 'auto', autocomplete: 'off'});
      return el('div', {class: 'dalila-q'}, el('label', {for: id, dir: 'auto'}, q.libelle),
        el('div', {class: 'dalila-champ'}, champ, q.unite ? el('span', {class: 'dalila-unite'}, q.unite) : null));
    });
    const tout = el('fieldset', {class: 'dalila-carte-tout'}, blocs, msg,
      el('button', {type: 'submit', class: 'dalila-bouton'}, t('carteEnvoyer')));
    const f = el('form', {class: 'dalila-carte', novalidate: true}, tout);
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      const lignes = [];
      for (const q of questions) {
        const id = `dalila-c${n}-${q.code}`;
        let v = '';
        if (q.type.startsWith('choix')) v = [...f.querySelectorAll(`input[name="${id}"]:checked`)].map(i => i.value).join(', ');
        else { v = f.querySelector(`#${id}`).value.replace(/\s+/g, ' ').trim(); if (v && q.unite) v += ' ' + q.unite; }
        if (v) lignes.push(`• ${q.code.replace(/_/g, ' ')} : ${v}`);
      }
      const texte = lignes.join('\n');
      msg.hidden = true;
      if (!lignes.length) { msg.textContent = t('carteVide'); msg.hidden = false; return; }
      if (texte.length > 500) { msg.textContent = t('carteTrop', {n: texte.length}); msg.hidden = false; return; }
      envoyer(texte);
    });
    return f;
  }

  function rendreTexte(texte) {
    const choix = [], questions = [], bloc = el('div', {class: 'dalila-texte', dir: 'auto'});
    texte = texte.replace(/\[\[QUESTION:([^\]\n]*)\]\]/g, (_, corps) => { const q = lireQuestion(corps); if (q) questions.push(q); return ''; });
    let liste = null, tableau = [];
    // Tableau écrit « | a | b | » (ex. « résume sous forme de tableau ») : vrai tableau, cellules construites une à une.
    const finirTableau = () => {
      if (!tableau.length) return;
      const lignes = tableau.map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      const separateur = l => l.every(c => /^:?-+:?$/.test(c));
      const entete = lignes.length > 1 && separateur(lignes[1]);
      const rangee = (cellules, tag) => el('tr', {}, cellules.map(c => el(tag, tag === 'th' ? {scope: 'col'} : {}, enLigne(c, choix))));
      const corpsTableau = lignes.slice(entete ? 1 : 0).filter(l => !separateur(l));
      bloc.append(el('div', {class: 'dalila-tableau'}, el('table', {},
        entete ? el('thead', {}, rangee(lignes[0], 'th')) : null, el('tbody', {}, corpsTableau.map(l => rangee(l, 'td'))))));
      tableau = [];
    };
    for (const ligne of texte.split('\n')) {
      if (/^\s*\|.*\|\s*$/.test(ligne)) { liste = null; tableau.push(ligne); continue; }
      finirTableau();
      const titre = ligne.match(/^\s*#{1,6}\s+(.*)$/);
      if (titre) { liste = null; bloc.append(el('p', {class: 'dalila-intertitre'}, el('strong', {}, enLigne(titre[1].replace(/\*\*/g, ''), choix)))); continue; }
      const puce = ligne.match(/^\s*(?:[-*•]|\d{1,2}[.)])\s+(.*)$/);
      if (puce) { if (!liste) { liste = el('ul'); bloc.append(liste); } liste.append(el('li', {}, enLigne(puce[1], choix))); continue; }
      liste = null;
      if (ligne.trim()) bloc.append(el('p', {}, enLigne(ligne, choix)));
    }
    finirTableau();
    return {bloc, choix, questions};
  }

  /* ---------- interface ---------- */
  const bouton = el('button', {type: 'button', class: 'dalila-lanceur', 'aria-expanded': 'false', 'aria-controls': 'dalila-panneau'});
  const panneau = el('section', {id: 'dalila-panneau', class: 'dalila-panneau', role: 'dialog', 'aria-modal': 'false', hidden: true});
  const fil = el('div', {class: 'dalila-fil', 'aria-live': 'polite'});
  const saisie = el('textarea', {class: 'dalila-saisie', rows: '1', maxlength: '500'});
  const compteur = el('span', {class: 'dalila-compteur', 'aria-hidden': 'true'});
  const envoyerBtn = el('button', {type: 'submit', class: 'dalila-envoyer'});
  const microBtn = el('button', {type: 'button', class: 'dalila-micro', hidden: true});
  const zoneVoix = el('div', {class: 'dalila-voix', role: 'status', hidden: true});
  const formulaire = el('form', {class: 'dalila-formulaire'}, el('label', {class: 'dalila-sr', for: 'dalila-saisie'}), saisie, compteur, microBtn, envoyerBtn);
  saisie.id = 'dalila-saisie';
  const corps = el('div', {class: 'dalila-corps'});
  const entete = el('header', {class: 'dalila-entete'});

  function construireEntete() {
    entete.replaceChildren(
      el('div', {class: 'dalila-identite'}, avatar('dalila-avatar', 40),
        el('div', {}, el('h2', {id: 'dalila-titre'}, t('titre')), el('p', {}, etat.compte ? (etat.compte.nom || etat.compte.email) : t('sousTitre')))),
      el('div', {class: 'dalila-actions'},
        el('button', {type: 'button', class: 'dalila-icone', title: t('nouvelle'), 'aria-label': t('nouvelle'), onclick: () => nouvelle()}, icone('plus')),
        el('button', {type: 'button', class: 'dalila-icone', title: t('historique'), 'aria-label': t('historique'), 'aria-pressed': String(etat.vue === 'historique'), onclick: () => montrer(etat.vue === 'historique' ? 'chat' : 'historique')}, icone('liste')),
        el('button', {type: 'button', class: 'dalila-icone', title: t('compte'), 'aria-label': t('compte'), 'aria-pressed': String(etat.vue === 'compte'), onclick: () => montrer(etat.vue === 'compte' ? 'chat' : 'compte')}, icone('personne')),
        el('button', {type: 'button', class: 'dalila-icone', title: t('fermer'), 'aria-label': t('fermer'), onclick: () => basculer(false)}, icone('fermer'))));
    panneau.setAttribute('aria-labelledby', 'dalila-titre');
  }

  function textes() {
    const l = langue();
    panneau.lang = l; panneau.dir = l === 'ar' ? 'rtl' : 'ltr';
    bouton.replaceChildren(avatar('dalila-lanceur-avatar', 40), el('span', {class: 'dalila-lanceur-texte'}, t('ouvrir')));
    bouton.setAttribute('aria-label', t('ouvrir'));
    saisie.placeholder = t('placeholder');
    formulaire.querySelector('label').textContent = t('placeholder');
    envoyerBtn.textContent = t('envoyer');
    compteur.textContent = t('compteur', {n: saisie.value.length});
    peindreMicro();
    construireEntete();
    if (etat.vue !== 'chat') montrer(etat.vue);
  }

  /* Avis sur une réponse (cas d'utilisation 8) : pouce levé ou baissé ; sur un pouce baissé, raison et commentaire
     facultatifs. Recliquer sur le pouce choisi retire l'avis. Un avis négatif aide Dalila à apprendre, sous contrôle. */
  function barreAvis(messageId, initial = {}) {
    const raisons = T[langue()].raisons || T.fr.raisons;
    let valeur = initial.avis ?? null;
    const haut = el('button', {type: 'button', class: 'dalila-pouce', 'aria-label': t('utile'), title: t('utile')}, icone('pouce', 16));
    const bas = el('button', {type: 'button', class: 'dalila-pouce', 'aria-label': t('pasUtile'), title: t('pasUtile')}, icone('pouce_bas', 16));
    const etatAvis = el('span', {class: 'dalila-avis-etat', role: 'status'});
    const zone = el('div', {class: 'dalila-avis-form', hidden: true});
    const peindre = () => { haut.setAttribute('aria-pressed', String(valeur === 1)); bas.setAttribute('aria-pressed', String(valeur === -1)); };
    const chemin = `/conversations/${encodeURIComponent(etat.conversation)}/messages/${messageId}/avis`;
    async function poser(v, raison = null, commentaire = null) {
      try {
        await appel(chemin, {method: 'PUT', body: JSON.stringify({valeur: v, raison, commentaire: commentaire || null})});
        valeur = v; etatAvis.textContent = t('merciAvis'); zone.hidden = true;
      } catch (e) { etatAvis.textContent = erreur(e.code); }
      peindre();
    }
    async function retirer() {
      try { await appel(chemin, {method: 'DELETE'}); valeur = null; etatAvis.textContent = t('avisRetire'); zone.hidden = true; }
      catch (e) { etatAvis.textContent = erreur(e.code); }
      peindre();
    }
    let raisonChoisie = initial.avis_raison ?? null;
    const choixRaisons = el('div', {class: 'dalila-avis-raisons', role: 'radiogroup', 'aria-label': t('avisQuestion')},
      Object.entries(raisons).map(([k, lib]) => {
        const b = el('button', {type: 'button', role: 'radio', 'aria-checked': String(raisonChoisie === k)}, lib);
        b.addEventListener('click', () => { raisonChoisie = k; choixRaisons.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', String(x === b))); });
        return b;
      }));
    const commentaire = el('textarea', {rows: 2, maxlength: 300, placeholder: t('avisCommentaire'), 'aria-label': t('avisCommentaire'), dir: 'auto'});
    if (initial.avis_commentaire) commentaire.value = initial.avis_commentaire;
    zone.append(el('p', {}, t('avisQuestion')), choixRaisons, commentaire,
      el('button', {type: 'button', class: 'dalila-avis-envoyer', onclick: () => poser(-1, raisonChoisie, commentaire.value.trim())}, t('avisEnvoyer')));
    haut.addEventListener('click', () => (valeur === 1 ? retirer() : poser(1)));
    bas.addEventListener('click', () => {
      if (valeur === -1 && zone.hidden) { retirer(); return; }
      zone.hidden = !zone.hidden; etatAvis.textContent = '';
      if (!zone.hidden) commentaire.focus();
    });
    peindre();
    return el('div', {class: 'dalila-avis'}, el('div', {class: 'dalila-avis-boutons'}, haut, bas, etatAvis), zone);
  }

  /* ---------- carte des lots à côté de la conversation ----------
     La carte du site est chargée dans un cadre ; Dalila lui envoie un seul ordre, « montrer » une zone et des lots
     (identifiants donnés par les outils de Dalila, jamais par le texte du modèle). La carte ne répond que son état. */
  const carte = {panneau: null, cadre: null, etat: null, grand: null, prete: false, enAttente: null};
  // Lien « agrandir » : la carte en grand reçoit le même ordre dans l'ancre (#dalila=…), lue par dalila-pont.js
  function lienEnGrand(action) {
    const p = new URLSearchParams({zone: String(action.zone_id)});
    const lots = (action.lot_ids || []).filter(Number.isInteger).slice(0, 10);
    if (lots.length) p.set('lots', lots.join(','));
    if (Number.isInteger(action.focus)) p.set('focus', String(action.focus));
    return `${CARTE_URL.split('#')[0]}#dalila=${p.toString().replace(/%2C/g, ',')}`;
  }
  function construireCarte() {
    carte.etat = el('p', {class: 'dalila-note', role: 'status'});
    carte.cadre = el('iframe', {src: CARTE_URL, title: t('carteTitre'), class: 'dalila-carte-cadre', referrerpolicy: 'no-referrer',
      sandbox: 'allow-scripts allow-same-origin allow-popups'});
    carte.panneau = el('section', {class: 'dalila-carte-panneau', 'aria-label': t('carteTitre'), hidden: true},
      el('header', {class: 'dalila-carte-entete'},
        el('div', {}, el('h2', {}, t('carteTitre')), el('p', {}, t('carteNote'))),
        el('div', {class: 'dalila-actions'},
          carte.grand = el('a', {class: 'dalila-icone', href: CARTE_URL, target: '_blank', rel: 'noopener noreferrer', title: t('carteGrand'), 'aria-label': t('carteGrand')}, icone('plein', 18)),
          el('button', {type: 'button', class: 'dalila-icone', title: t('carteFermer'), 'aria-label': t('carteFermer'), onclick: () => fermerCarte()}, icone('fermer')))),
      carte.etat, carte.cadre);
    document.body.append(carte.panneau);
  }
  function envoyerOrdre(action) {
    carte.cadre.contentWindow.postMessage({type: 'dalila-carte:montrer', zone_id: action.zone_id,
      lot_ids: action.lot_ids || [], focus: action.focus ?? null}, ORIGINE_CARTE);
  }
  function montrerCarte(action) {
    if (!CARTE_URL || !action || !Number.isInteger(action.zone_id)) return;
    if (!carte.panneau) construireCarte();
    carte.panneau.hidden = false; carte.etat.textContent = '';
    carte.grand.href = lienEnGrand(action);
    document.body.classList.add('dalila-carte-ouverte');
    if (carte.prete) envoyerOrdre(action); else carte.enAttente = action;
  }
  function fermerCarte() {
    if (carte.panneau) carte.panneau.hidden = true;
    document.body.classList.remove('dalila-carte-ouverte');
  }
  window.addEventListener('message', ev => {
    if (!carte.cadre || ev.origin !== ORIGINE_CARTE || ev.source !== carte.cadre.contentWindow) return;
    const d = ev.data;
    if (!d || d.type !== 'dalila-carte:etat') return;
    if (d.pret) { carte.prete = true; if (carte.enAttente) { envoyerOrdre(carte.enAttente); carte.enAttente = null; } return; }
    if (d.ok === false) carte.etat.textContent = d.raison === 'zone_absente' ? t('carteZoneAbsente') : d.raison === 'lot_non_dessine' ? t('carteLotAbsent') : '';
  });

  /* ---------- voix (BF7-BF9) ----------
     Micro : accord affiché au premier usage ; l'audio part une fois, pour être transcrit, et n'est gardé nulle part.
     Le texte reconnu va dans le champ : la personne le relit et l'envoie elle-même (BF7).
     Écoute : chaque réponse de Dalila peut être lue à voix haute, dans la langue du texte (BF8).
     Service de voix absent : les boutons restent cachés, l'écrit continue. */
  const voix = {dispo: false, enregistreur: null, flux: null, morceaux: [], minuteur: null, lecteur: null, audio: null, annule: false};
  const DUREE_MAX_MS = 30000;
  function direVoix(texte, ...actions) {
    zoneVoix.replaceChildren(...(texte ? [el('p', {}, texte), ...actions] : []));
    zoneVoix.hidden = !texte;
  }
  function peindreMicro() {
    const actif = !!voix.enregistreur;
    microBtn.replaceChildren(icone(actif ? 'stop' : 'micro', 20));
    microBtn.setAttribute('aria-label', actif ? t('microStop') : t('micro'));
    microBtn.title = actif ? t('microStop') : t('micro');
    microBtn.setAttribute('aria-pressed', String(actif));
    microBtn.classList.toggle('actif', actif);
  }
  function arreterMicro(annuler = false) {
    clearTimeout(voix.minuteur);
    voix.annule = annuler;
    if (voix.enregistreur && voix.enregistreur.state !== 'inactive') voix.enregistreur.stop();
    else if (voix.flux) { voix.flux.getTracks().forEach(p => p.stop()); voix.flux = null; }
  }
  async function transcrire(blob) {
    direVoix(t('transcription'));
    microBtn.disabled = true;
    try {
      let r;
      try {
        r = await fetch(API + '/voix/transcrire', {method: 'POST', credentials: 'include', body: blob,
          headers: {'Content-Type': (blob.type || 'audio/webm').split(';')[0], 'X-Dalila': '1'}});
      } catch (e) { throw Object.assign(new Error('reseau'), {code: 'reseau'}); }
      const corps = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error('http'), {code: corps?.detail?.code || 'defaut'});
      const texte = (corps.texte || '').trim();
      if (!texte) { direVoix(t('rienEntendu')); return; }
      saisie.value = (saisie.value.trim() ? saisie.value.trim() + ' ' : '') + texte;
      saisie.value = saisie.value.slice(0, 500);
      compteur.textContent = t('compteur', {n: saisie.value.length}); ajuster();
      direVoix(''); saisie.focus();
    } catch (e) { direVoix(erreur(e.code)); }
    finally { microBtn.disabled = false; }
  }
  async function demarrerMicro() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { direVoix(t('microRefuse')); return; }
    try { voix.flux = await navigator.mediaDevices.getUserMedia({audio: true}); }
    catch (e) { direVoix(t('microRefuse')); return; }
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'].find(m => MediaRecorder.isTypeSupported?.(m));
    const rec = new MediaRecorder(voix.flux, type ? {mimeType: type} : undefined);
    voix.morceaux = []; voix.annule = false; voix.enregistreur = rec;
    rec.addEventListener('dataavailable', ev => { if (ev.data.size) voix.morceaux.push(ev.data); });
    rec.addEventListener('stop', () => {
      voix.flux?.getTracks().forEach(p => p.stop()); voix.flux = null; voix.enregistreur = null; peindreMicro();
      const blob = new Blob(voix.morceaux, {type: rec.mimeType || type || 'audio/webm'}); voix.morceaux = [];
      if (voix.annule) { direVoix(''); return; }
      if (blob.size) transcrire(blob); else direVoix(t('rienEntendu'));
    });
    rec.start();
    voix.minuteur = setTimeout(() => arreterMicro(), DUREE_MAX_MS);
    peindreMicro(); direVoix(t('ecoute'));
  }
  microBtn.addEventListener('click', () => {
    if (voix.enregistreur) { arreterMicro(); return; }
    let accepte = false;
    try { accepte = localStorage.getItem('dalila-micro-accord') === '1'; } catch (e) { /* stockage indisponible */ }
    if (accepte) { demarrerMicro(); return; }
    direVoix(t('microAccord'), el('button', {type: 'button', class: 'dalila-bouton', onclick: () => {
      try { localStorage.setItem('dalila-micro-accord', '1'); } catch (e) { /* stockage indisponible */ }
      demarrerMicro();
    }}, t('microOk')));
  });

  function arreterLecture() {
    if (voix.audio) { voix.audio.pause(); URL.revokeObjectURL(voix.audio.src); voix.audio = null; }
    if (voix.lecteur) { voix.lecteur.setAttribute('aria-pressed', 'false'); voix.lecteur.replaceChildren(icone('son', 16)); voix.lecteur.title = t('lire'); voix.lecteur.setAttribute('aria-label', t('lire')); voix.lecteur = null; }
  }
  async function lireAVoixHaute(texte, btn) {
    if (voix.lecteur === btn) { arreterLecture(); return; }
    arreterLecture();
    voix.lecteur = btn;
    btn.setAttribute('aria-pressed', 'true'); btn.replaceChildren(icone('stop', 16)); btn.title = t('arreter'); btn.setAttribute('aria-label', t('arreter'));
    try {
      const r = await appel('/voix/lire', {method: 'POST', body: JSON.stringify({texte: texte.slice(0, 4000)})});
      if (voix.lecteur !== btn) return;                         // arrêtée pendant la préparation
      const octets = Uint8Array.from(atob(r.audio_base64), c => c.charCodeAt(0));
      const audio = new Audio(URL.createObjectURL(new Blob([octets], {type: 'audio/wav'})));
      voix.audio = audio;
      audio.addEventListener('ended', () => { if (voix.audio === audio) arreterLecture(); });
      await audio.play();
    } catch (e) { if (voix.lecteur === btn) arreterLecture(); direVoix(erreur(e.code)); }
  }
  const boutonLire = texte => {
    const b = el('button', {type: 'button', class: 'dalila-lire', hidden: !voix.dispo, title: t('lire'), 'aria-label': t('lire'), 'aria-pressed': 'false'}, icone('son', 16));
    b.addEventListener('click', () => lireAVoixHaute(texte, b));
    return b;
  };
  function activerVoix(dispo) {
    voix.dispo = dispo;
    microBtn.hidden = !dispo;
    fil.querySelectorAll('.dalila-lire').forEach(b => { b.hidden = !dispo; });
  }

  // Réponse de Dalila : la mascotte à côté de la bulle.
  const ligneDalila = message => el('div', {class: 'dalila-ligne'}, avatar('dalila-message-avatar', 30), message);

  function ajouterMessage(role, texte, extra = {}) {
    const bulle = el('div', {class: `dalila-message dalila-${role}`});
    if (role === 'dalila') {
      const {bloc, choix, questions} = rendreTexte(texte);
      bulle.append(bloc);
      if (questions.length) bulle.append(carteQuestions(questions));
      if (choix.length) bulle.append(el('div', {class: 'dalila-choix'}, choix.map(c => el('button', {type: 'button', onclick: () => envoyer(c)}, c))));
      if (extra.carte && CARTE_URL) bulle.append(el('button', {type: 'button', class: 'dalila-voir-carte', onclick: () => montrerCarte(extra.carte)}, icone('carte', 16), t('carteVoir')));
      if (extra.a_confirmer?.length) bulle.append(el('details', {class: 'dalila-details dalila-confirmer'}, el('summary', {}, t('aConfirmer')),
        el('ul', {}, extra.a_confirmer.map(p => el('li', {dir: 'auto'}, p.texte, p.note ? el('small', {}, ' — ' + p.note) : null)))));
      if (extra.sources?.length) bulle.append(el('details', {class: 'dalila-details'}, el('summary', {}, `${t('sources')} (${extra.sources.length})`),
        el('ul', {}, extra.sources.map(s => { const u = s.url && lienSur(s.url); return el('li', {dir: 'auto'}, u ? lien(u, s.titre || u) : (s.titre || ''), s.date ? el('small', {}, ' · ' + s.date) : null); }))));
      bulle.append(boutonLire(texte));
      const mid = extra.message_id ?? (role === 'dalila' && extra.role === 'dalila' ? extra.id : null);
      if (mid && etat.conversation) bulle.append(barreAvis(mid, extra));
      fil.append(ligneDalila(bulle));
    } else {
      bulle.append(el('p', {dir: 'auto'}, texte));
      if (extra.donnees_masquees?.length) bulle.append(el('p', {class: 'dalila-note'}, t('masquees')));
      fil.append(bulle);
    }
    fil.scrollTop = fil.scrollHeight;
    return bulle;
  }

  function accueil() {
    fil.replaceChildren();
    ajouterMessage('dalila', t('bienvenue'));
  }

  async function nouvelle() {
    etat.conversation = null;
    try { localStorage.removeItem('dalila-conversation'); } catch (e) { /* stockage indisponible */ }
    montrer('chat'); accueil(); saisie.focus();
  }

  async function ouvrirConversation(id) {
    try {
      const r = await appel(`/conversations/${encodeURIComponent(id)}`, {method: 'GET'});
      etat.conversation = id;
      try { localStorage.setItem('dalila-conversation', id); } catch (e) { /* stockage indisponible */ }
      montrer('chat'); fil.replaceChildren();
      for (const m of r.messages) ajouterMessage(m.role, m.texte, m);
      if (!r.messages.length) accueil();
    } catch (e) { if (e.statut === 404) { nouvelle(); } else montrer('chat', erreur(e.code)); }
  }

  async function envoyer(texte) {
    texte = (texte || '').trim();
    if (!texte || etat.envoi) return;
    etat.envoi = true; envoyerBtn.disabled = true;
    fil.querySelectorAll('.dalila-choix button').forEach(b => { b.disabled = true; });
    fil.querySelectorAll('.dalila-carte-tout').forEach(f => { f.disabled = true; });   // une carte ne sert qu'une fois
    ajouterMessage('utilisateur', texte);
    saisie.value = ''; compteur.textContent = t('compteur', {n: 0}); ajuster();
    const attente = ligneDalila(el('div', {class: 'dalila-message dalila-dalila dalila-attente', role: 'status'},
      el('span', {class: 'dalila-points', 'aria-hidden': 'true'}, el('i'), el('i'), el('i')), el('bdi', {}, t('attente'))));
    fil.append(attente); fil.scrollTop = fil.scrollHeight;
    try {
      if (!etat.conversation) {
        etat.conversation = (await appel('/conversations', {method: 'POST'})).id;
        try { localStorage.setItem('dalila-conversation', etat.conversation); } catch (e) { /* stockage indisponible */ }
      }
      const r = await appel(`/conversations/${encodeURIComponent(etat.conversation)}/messages`, {method: 'POST', body: JSON.stringify({message: texte})});
      attente.remove();
      if (r.donnees_masquees?.length) [...fil.querySelectorAll('.dalila-utilisateur')].pop()?.append(el('p', {class: 'dalila-note'}, t('masquees')));
      ajouterMessage('dalila', r.reponse, r);
      if (r.carte) montrerCarte(r.carte);          // la carte suit la conversation, sans clic
    } catch (e) {
      attente.remove();
      fil.append(el('div', {class: 'dalila-message dalila-erreur', role: 'alert'}, erreur(e.code)));
      if (e.statut === 404) { etat.conversation = null; }
    } finally {
      etat.envoi = false; envoyerBtn.disabled = false; saisie.focus();
    }
  }

  async function montrer(vue, message) {
    etat.vue = vue;
    construireEntete();
    corps.replaceChildren();
    if (vue === 'chat') {
      corps.append(fil, zoneVoix, formulaire);
      if (message) fil.append(el('div', {class: 'dalila-message dalila-erreur', role: 'alert'}, message));
      return;
    }
    const zone = el('div', {class: 'dalila-vue'});
    corps.append(zone);
    if (vue === 'historique') {
      zone.append(el('h3', {}, t('historique')));
      try {
        const r = await appel('/conversations', {method: 'GET'});
        if (!r.conversations.length) zone.append(el('p', {class: 'dalila-vide'}, t('aucune')));
        const liste = el('ul', {class: 'dalila-liste'});
        for (const c of r.conversations) {
          liste.append(el('li', {},
            el('button', {type: 'button', class: 'dalila-ouvrir', onclick: () => ouvrirConversation(c.id)},
              el('span', {dir: 'auto'}, c.titre || t('nouvelle')), el('small', {}, new Date(c.mise_a_jour_le).toLocaleString(langue() === 'ar' ? 'ar-TN' : langue() === 'en' ? 'en-GB' : 'fr-FR', {dateStyle: 'medium', timeStyle: 'short'}))),
            el('button', {type: 'button', class: 'dalila-icone', 'aria-label': `${t('supprimer')} : ${c.titre || ''}`, title: t('supprimer'), onclick: async () => {
              if (!confirm(t('confirmerSuppr'))) return;
              try { await appel(`/conversations/${c.id}`, {method: 'DELETE'}); if (etat.conversation === c.id) etat.conversation = null; montrer('historique'); } catch (e) { montrer('historique'); }
            }}, icone('corbeille', 18))));
        }
        zone.append(liste);
      } catch (e) { zone.append(el('p', {class: 'dalila-erreur', role: 'alert'}, erreur(e.code))); }
      if (!etat.compte) zone.append(el('p', {class: 'dalila-note'}, t('visiteur', {j: etat.jours})));
      return;
    }
    // compte
    if (etat.compte) {
      zone.append(el('h3', {}, t('compte')), el('p', {}, t('connecteComme') + ' ', el('strong', {}, etat.compte.email)),
        el('button', {type: 'button', class: 'dalila-bouton secondaire', onclick: async () => {
          try { await appel('/deconnexion', {method: 'POST'}); } finally { etat.compte = null; etat.conversation = null; nouvelle(); }
        }}, t('deconnexion')));
      // Mes demandes : formulaires envoyés depuis la page formulaire en étant connecté (référence, démarche, état)
      const bloc = el('section', {class: 'dalila-demandes', 'aria-labelledby': 'dalila-mes-demandes'}, el('h3', {id: 'dalila-mes-demandes'}, t('mesDemandes')));
      zone.append(bloc);
      try {
        const r = await appel('/demandes', {method: 'GET'});
        if (!r.demandes.length) bloc.append(el('p', {class: 'dalila-vide'}, t('aucuneDemande')));
        else bloc.append(el('ul', {class: 'dalila-liste'}, r.demandes.map(d => el('li', {class: 'dalila-demande'},
          el('div', {},
            el('strong', {dir: 'ltr'}, d.reference), ' ',
            el('span', {class: `dalila-etat ${d.consultee ? 'vu' : ''}`}, d.consultee ? t('consultee') : t('envoyee')),
            el('p', {dir: 'auto'}, d.service || '', d.parcours ? el('small', {}, ' · ' + d.parcours) : null),
            el('small', {}, new Date(d.envoyee_le).toLocaleString(langue() === 'ar' ? 'ar-TN' : langue() === 'en' ? 'en-GB' : 'fr-FR', {dateStyle: 'medium', timeStyle: 'short'})))))));
        bloc.append(el('p', {class: 'dalila-note'}, t('depotNonOfficiel')));
      } catch (e) { bloc.append(el('p', {class: 'dalila-erreur', role: 'alert'}, erreur(e.code))); }
      // Compte créé avant la mémoire : elle n'est utilisée qu'après acceptation du nouveau texte
      if (!etat.compte.accord_a_jour && etat.accord) {
        const msg = el('p', {class: 'dalila-erreur', role: 'alert', hidden: true});
        zone.append(el('section', {class: 'dalila-demandes', 'aria-labelledby': 'dalila-nouvel-accord'},
          el('h3', {id: 'dalila-nouvel-accord'}, t('nouvelAccord')), el('p', {class: 'dalila-note'}, t('nouvelAccordNote')),
          el('p', {dir: 'auto'}, etat.accord.textes?.[langue()] || etat.accord.textes?.fr || ''), msg,
          el('button', {type: 'button', class: 'dalila-bouton', onclick: async () => {
            try {
              const r = await appel('/accord', {method: 'POST', body: JSON.stringify({accord_version: etat.accord.version})});
              etat.compte = r.compte; montrer('compte');
            } catch (e) { msg.textContent = erreur(e.code); msg.hidden = false; }
          }}, t('accepterAccord'))));
      }
      // « Ce que Dalila retient de moi » : le texte exact joint au modèle (affiché comme texte, jamais comme HTML)
      if (etat.compte.memoire) {
        const souvenir = el('section', {class: 'dalila-demandes', 'aria-labelledby': 'dalila-memoire-titre'},
          el('h3', {id: 'dalila-memoire-titre'}, t('memoireTitre')), el('p', {class: 'dalila-note'}, t('memoireNote')));
        zone.append(souvenir);
        try {
          const r = await appel('/memoire', {method: 'GET'});
          souvenir.append(r.memoire ? el('pre', {class: 'dalila-memoire', dir: 'auto'}, r.memoire) : el('p', {class: 'dalila-vide'}, t('memoireVide')));
        } catch (e) { souvenir.append(el('p', {class: 'dalila-erreur', role: 'alert'}, erreur(e.code))); }
      }
      return;
    }
    let mode = 'connexion';
    const rendreFormulaire = () => {
      const msg = el('p', {class: 'dalila-erreur', role: 'alert', hidden: true});
      const email = el('input', {type: 'email', id: 'dalila-email', autocomplete: 'email', required: true, maxlength: '254'});
      const mdp = el('input', {type: 'password', id: 'dalila-mdp', autocomplete: mode === 'connexion' ? 'current-password' : 'new-password', required: true, minlength: mode === 'connexion' ? null : '10', maxlength: '200'});
      const nom = el('input', {type: 'text', id: 'dalila-nom', autocomplete: 'name', maxlength: '80'});
      const accord = el('input', {type: 'checkbox', id: 'dalila-accord', required: true});
      const f = el('form', {class: 'dalila-compte'},
        el('div', {class: 'dalila-onglets', role: 'tablist'},
          el('button', {type: 'button', role: 'tab', 'aria-selected': String(mode === 'connexion'), onclick: () => { mode = 'connexion'; rendreFormulaire(); }}, t('connexion')),
          el('button', {type: 'button', role: 'tab', 'aria-selected': String(mode === 'inscription'), onclick: () => { mode = 'inscription'; rendreFormulaire(); }}, t('inscription'))),
        el('label', {for: 'dalila-email'}, t('email')), email,
        el('label', {for: 'dalila-mdp'}, t('mdp')), mdp,
        mode === 'inscription' ? [el('small', {}, t('mdpAide')), el('label', {for: 'dalila-nom'}, t('nom')), nom,
          el('div', {class: 'dalila-accord'}, accord, el('label', {for: 'dalila-accord'}, t('accepte') + ' ' + (etat.accord?.textes?.[langue()] || etat.accord?.textes?.fr || '')))] : null,
        msg, el('button', {type: 'submit', class: 'dalila-bouton'}, mode === 'connexion' ? t('connexion') : t('inscription')));
      f.addEventListener('submit', async ev => {
        ev.preventDefault();
        msg.hidden = true;
        try {
          const r = mode === 'connexion'
            ? await appel('/connexion', {method: 'POST', body: JSON.stringify({email: email.value.trim(), mot_de_passe: mdp.value})})
            : await appel('/inscription', {method: 'POST', body: JSON.stringify({email: email.value.trim(), mot_de_passe: mdp.value, nom: nom.value.trim() || null, accord_version: etat.accord?.version || ''})});
          etat.compte = r.compte;
          montrer('historique');
        } catch (e) { msg.textContent = erreur(e.code); msg.hidden = false; mdp.value = ''; }
      });
      zone.replaceChildren(el('h3', {}, t('compte')), el('p', {class: 'dalila-note'}, t('visiteur', {j: etat.jours})), f);
    };
    rendreFormulaire();
  }

  // + bordures : sans elles le champ gardait 2 px de trop peu et affichait une barre de défilement.
  function ajuster() { saisie.style.height = 'auto'; saisie.style.height = Math.min(saisie.scrollHeight + saisie.offsetHeight - saisie.clientHeight, 140) + 'px'; }

  function basculer(ouvrir) {
    etat.ouvert = ouvrir;
    panneau.hidden = !ouvrir;
    bouton.setAttribute('aria-expanded', String(ouvrir));
    document.body.classList.toggle('dalila-ouverte', ouvrir);
    if (!ouvrir) { fermerCarte(); arreterMicro(true); arreterLecture(); }
    if (ouvrir) { if (etat.vue === 'chat') saisie.focus(); } else bouton.focus();
  }

  formulaire.addEventListener('submit', ev => { ev.preventDefault(); envoyer(saisie.value); });
  saisie.addEventListener('input', () => { compteur.textContent = t('compteur', {n: saisie.value.length}); ajuster(); });
  saisie.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); envoyer(saisie.value); } });
  bouton.addEventListener('click', () => basculer(!etat.ouvert));
  panneau.addEventListener('keydown', ev => { if (ev.key === 'Escape') basculer(false); });
  // La langue du site change (sélecteur) : la bulle suit.
  new MutationObserver(textes).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});

  panneau.append(entete, corps);
  document.body.append(bouton, panneau);
  textes();
  accueil();
  montrer('chat');

  appel('/etat', {method: 'GET'}).then(async r => {
    etat.compte = r.compte; etat.accord = r.accord; etat.jours = r.conservation_visiteurs_jours; etat.pret = r.pret;
    construireEntete();
    let id = null;
    try { id = localStorage.getItem('dalila-conversation'); } catch (e) { /* stockage indisponible */ }
    if (id && /^[0-9a-f-]{36}$/.test(id)) await ouvrirConversation(id);
  }).catch(() => { /* API injoignable : l'erreur s'affiche au premier envoi */ });
  appel('/voix/etat', {method: 'GET'}).then(r => activerVoix(!!r.disponible)).catch(() => activerVoix(false));
})();
