# Vidéo de l'accueil : prompt et intégration

La séquence de l'accueil défile au rythme du scroll : chaque position de défilement affiche une image de la vidéo. Pour que l'effet fonctionne, la vidéo doit être **un plan fixe unique** (caméra immobile, sans coupe) où seul le chantier évolue.

## 1. Générer la vidéo

Outils compatibles : Sora, Runway (Gen-4), Kling, Luma, Veo, etc. Les prompts sont en anglais, langue la mieux comprise par ces outils.

**Réglages** : 16:9, 1920×1080 minimum, 10 s (8 à 12 s conviennent), 24 images/s, sans son.

### Prompt principal (texte → vidéo)

```text
Photorealistic construction time-lapse, single continuous locked-off shot, the camera never moves.
Elevated three-quarter view from a 15-metre drone hovering still, looking at one plot inside a modern
industrial zone in Tunisia: flat land, paved access road in the foreground, existing grey and white
warehouses on both sides, power lines and low hills in the distance, clear Mediterranean daylight.

Over ten seconds, on the same plot:
0–2 s: an empty, levelled sandy plot marked with survey stakes and a small sign.
2–4 s: surveyors and excavators mark the footprint, foundation trenches are dug, a concrete slab is poured.
4–8 s: a tower crane rises, steel columns and roof trusses go up, insulated metal wall panels and a
sawtooth roof are installed, a glass-fronted office block is built on the left side of the hall.
8–10 s: a finished modern light-industrial factory: light grey metal cladding with a thin red band,
three loading-dock doors, rooftop solar panels, landscaped edges, two trucks parked at the docks.

Consistent sun position and lighting throughout, realistic materials and shadows, sharp detail, no
camera shake. Keep the factory in the centre-right of the frame and the left third calm (sky and ground).
```

### Prompt négatif (si l'outil le permet)

```text
camera movement, zoom, pan, cuts, scene change, morphing, warping buildings, people close-up,
text, letters, logos, watermark, residential houses, villas, apartment buildings, night, rain, fog
```

### Variante plus fiable : image de départ + image d'arrivée

Si l'outil accepte une première et une dernière image (Runway, Kling, Luma), générez d'abord deux images fixes avec un générateur d'images, **même cadrage et même lumière**, puis demandez la transition.

- Première image : `Photorealistic elevated three-quarter view from a still drone at 15 m of an empty levelled sandy plot with survey stakes inside a modern industrial zone in Tunisia, paved road in the foreground, grey and white warehouses on both sides, power lines and low hills in the distance, clear daylight, 16:9`
- Dernière image : reprendre exactement le même texte en remplaçant le terrain vide par `a finished modern light-industrial factory with light grey metal cladding, a thin red band, a sawtooth roof with solar panels, a glass office block on the left, three loading docks and two trucks`.
- Prompt de transition : `Construction time-lapse from empty plot to finished factory: foundations, steel frame, tower crane, cladding, roof. Locked-off camera, no movement, consistent lighting.`

## 2. Vérifier la vidéo

- La caméra ne bouge pas et aucun bâtiment voisin ne se déforme.
- Les quatre étapes sont visibles : terrain, plan/fondations, chantier, usine terminée.
- Aucune personne identifiable, aucun texte, logo ou filigrane.
- Le tiers gauche reste lisible sous le texte (ciel ou sol, sans détail important).

## 3. Intégrer la vidéo

Depuis la racine du projet :

```text
py -3.12 tools/make_hero_frames.py chemin\vers\usine.mp4
```

Le script extrait 150 images (version bureau 1600 px et version mobile portrait), écrit `redesign/public/animation/factory/` et son `manifest.json`, puis l'accueil les utilise au prochain rechargement. Tant que ce dossier n'existe pas, l'accueil affiche l'illustration dessinée de remplacement.

Options utiles :

- `--start 0.5 --end 9.5` : couper une intro ou une fin inutile.
- `--bounds 0 0.2 0.4 0.8 1` : moments (de 0 à 1) où commencent les étapes terrain, plan, chantier et usine. Exemple : si les fondations commencent à 2 s d'une vidéo de 10 s, la deuxième valeur vaut 0.2.
- `--mobile-focus 0.6` : partie de l'image conservée sur téléphone (0 = gauche, 1 = droite).
- `--quality 70` : compromis poids/qualité des images WebP (environ 10 à 15 Mo au total pour 150 images).

Relancer le script remplace la séquence précédente.

## 4. Droits

Vérifiez que les conditions d'utilisation de l'outil autorisent la publication des vidéos générées, et conservez le prompt et la date de génération avec le projet. L'accueil n'affiche aucune mention sur l'origine des images (retirée le 29/11/2026).
