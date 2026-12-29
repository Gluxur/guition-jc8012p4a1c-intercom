# Handoff — tests carte de l'assistant vocal (soir du 2026-11-28)

Branche `feat/voice-assistant` (basée sur `feat/ui-screenshots`, pas `main`),
poussée ; firmware publié en v3.0.0-beta.3. 321/321 tests host verts.
L'assistant vocal n'a encore jamais été testé sur la carte (la beta.2 y a
tourné : abonnement HA OK, cf. § 0 pour l'écran).

Références : design `docs/superpowers/specs/2026-11-28-voice-assistant-design.md`,
plan `docs/superpowers/plans/2026-11-28-voice-assistant.md`, config HA
`docs/server-setup.md` § « Voice assistant ("Hé Maison") ».

## 0. Écran figé (v3.0.0-beta.2)

Les gels des 27-28/11 venaient de la barre d'état (bandes 753x43 / 754x43,
erratum PPA DIG-734). La beta.2 les découpe en colonnes et redémarre la carte
si le moteur PPA se bloque quand même.

- [ ] Plus de `bande WxH sans découpe PPA sûre` au boot.
- [ ] Si `PPA SRM sans fin de transaction (#n, bande WxH)` apparaît : noter
      WxH, puis `net_wdt: redémarrage : moteur PPA bloqué` doit suivre (≤ 5 s,
      ou après l'appel en cours).
- [ ] Journal SD du jour reste à quelques centaines de Ko. Supprimer les
      journaux du 27 et du 28 (430 Mo) ; éteindre le serveur de fichiers.

## 1. Bascule du codec (bloquant : à faire en premier)

Le seul risque matériel. Tout le reste suppose qu'elle marche.

```powershell
cd test_apps
.\run.ps1 -Flash        # remplace l'appli !
```

Menu Unity : lancer `[audio]`, surtout « ES8311: bascule 8 -> 16 -> 8 kHz,
cadence et duree ». Attendu : PASS, cadence mesurée ≈ 16000 puis ≈ 8000
éch./s, retour à 8 kHz < 50 ms, veto respecté. Noter les durées `codec ... Hz
en N us` du log.

Puis reflasher l'appli : `cd ..` puis `.\run.ps1 -Flash`.

**Si > 50 ms ou clic audible** : repli prévu au design : sonnerie
suréchantillonnée à 16 kHz, passage à 8 kHz seulement au décroché. Revenir avec
les chiffres, ce n'est pas codé.

## 2. Config Home Assistant (pas à pas)

Ordre conseillé : valider toute la chaîne avec un wake word **fourni**
(`ok_nabu`), puis seulement entraîner « Hé Maison ». Sinon, en cas d'échec,
impossible de savoir si c'est le modèle ou le reste.

Les noms de menus sont ceux de HA en français ; entre parenthèses l'anglais.

### 2.1 Prérequis

- Compte HA administrateur. (Plus de « mode avancé » à activer : l'interrupteur
  du profil a disparu dans les versions 2026.)
- La tablette en **v3.0.0-beta.3** et connectée à HA (entités Visiophone
  disponibles).

### 2.2 Installer les moteurs (sur le NUC)

HA OS / Supervised : *Paramètres → Applications → Boutique* (anciennement
*Modules complémentaires* / *Add-ons* ; les add-ons s'appellent désormais
« apps »).

1. **openWakeWord** → Installer → cocher *Démarrage au boot* → Démarrer.
2. **Speech-to-Phrase** → Installer → Démarrer. Rapide et en français, mais ne
   comprend QUE les phrases construites à partir des entités, pièces et étages
   exposés à Assist (§ 2.5). Alternative pour des phrases libres :
   **Whisper** (option *language* = `fr`, modèle `small-int8` ou plus si le
   NUC suit). Les deux peuvent coexister : un pipeline chacun.
3. **Piper** (TTS) → Installer → Démarrer. Facultatif : la tablette ne joue
   aucun son, mais SANS TTS l'écran n'affiche que « C'est fait » ; AVEC TTS il
   affiche le texte de la réponse de HA (« Volets fermés »…).
4. *Paramètres → Appareils et services* : chaque add-on apparaît en
   **Découvert** (intégration *Wyoming Protocol*) → **Configurer** →
   Valider. Trois entrées Wyoming au final.

HA en Docker (pas d'add-ons) : conteneurs `rhasspy/wyoming-openwakeword`
(port 10400), `rhasspy/wyoming-speech-to-phrase` (10300 ; ou
`rhasspy/wyoming-whisper`), `rhasspy/wyoming-piper` (10200), puis
*Ajouter une intégration → Wyoming Protocol* avec hôte = IP du NUC et le port.

### 2.3 Créer le pipeline

*Paramètres → Assistants vocaux → Ajouter un assistant*
(*Settings → Voice assistants → Add assistant*) :

| Champ | Valeur |
|---|---|
| Nom | `Maison` |
| Langue | Français |
| Agent de conversation | Home Assistant (cocher *Préférer la gestion locale* si un LLM est aussi configuré) |
| Reconnaissance vocale (STT) | Speech-to-Phrase (ou faster-whisper), langue Français |
| Synthèse vocale (TTS) | Piper, voix française (ex. `fr_FR-siwis-medium`), ou aucune |

Puis le mot d'activation, dans la FENÊTRE de l'assistant (clic sur son nom
dans la liste) : menu **⋮** en haut à droite de la fenêtre → **Ajouter un mot
d'activation en streaming** (*Add streaming wake word*). Une section *Moteur
de mot d'activation en streaming* apparaît EN BAS : **openwakeword** → **ok
nabu** → **Créer** / **Mettre à jour**. Le ⋮ n'existe que si openWakeWord est
ajouté comme intégration Wyoming (§ 2.2, point 4).

### 2.4 Rattacher la tablette

1. Tablette : *Configuration → Assistant vocal* ON, ou sur la fiche de
   l'appareil dans HA le switch **Voice assistant** (section Configuration).
2. *Paramètres → Appareils et services → ESPHome → Visiophone* : une entité
   **Assist satellite** doit être apparue, avec un sélecteur **Assistant**
   (pipeline). Absente → sur l'entrée ESPHome : ⋮ → **Recharger** (les
   capacités vocales ne sont lues qu'à la connexion).
3. Sélecteur **Assistant** → `Maison`.
4. Vérifier : icône micro en haut de la tablette, log `voice: pipeline accepté,
   envoi du micro`.
5. Dire « OK Nabu » → bandeau « Je vous écoute... » sur la tablette.

### 2.5 Ce que l'assistant a le droit de piloter

*Paramètres → Assistants vocaux → onglet Exposer* (*Expose*) : exposer les
volets (`cover.*`) et la scène du coucher. Rien de non exposé n'est pilotable
par la voix, et Speech-to-Phrase n'apprend que ce qui est exposé (il se
ré-entraîne seul après un changement, ~1 min).

### 2.6 « ferme les volets à l'étage »

1. *Paramètres → Zones, étiquettes et étages* (*Areas, labels & zones*) →
   **Créer un étage** : nom `Étage`, alias `étage`, `premier étage`.
2. Rattacher à cet étage les pièces du haut (chambres, SdB…) : modifier chaque
   pièce → champ *Étage*.
3. Chaque volet doit être dans l'une de ces pièces (fiche de l'entité →
   *Pièce*).
4. **Tester d'abord au clavier**, sans la tablette : icône Assist (bulle en
   haut à droite du tableau de bord) → choisir `Maison` → taper
   `ferme les volets à l'étage`. Si la phrase n'est pas comprise, essayer
   `ferme les volets de l'étage` : la tournure exacte dépend des phrases
   françaises intégrées. Si aucune ne passe, faire comme au § 2.7 avec un
   déclencheur phrase `ferme les volets à l'étage` et l'action
   *Volet : fermer* ciblant l'étage `Étage`.

### 2.7 « je vais me coucher » → scène

*Paramètres → Automatisations et scènes → Créer une automatisation* :

- **Déclencheur** : *Phrase* (*Sentence*) → `je vais me coucher` ; ajouter
  aussi `bonne nuit`, `on va se coucher`.
- **Action** : *Scène : activer* → la scène du coucher.
- **Action** (facultatif, affichée sur la tablette si Piper est configuré) :
  *Définir la réponse de la conversation* → `Bonne nuit`.

Tester au clavier comme au § 2.6.4, puis à la voix.

### 2.8 Wake word « Hé Maison » (une fois tout le reste validé)

1. Entraîner le modèle : notebook Colab officiel d'openWakeWord
   (doc HA : *Voice control → Create your own wake word*). Le notebook
   synthétise la phrase avec des voix ANGLAISES : l'écrire phonétiquement,
   par ex. `hey maizon`, et écouter l'échantillon généré avant de lancer
   l'entraînement (~1 h). Résultat : un fichier `hey_maizon.tflite`.
2. Copier le `.tflite` dans `/share/openwakeword/` du NUC (add-on
   *Samba share* ou *File editor*) ; en Docker, dans le dossier monté
   avec `--custom-model-dir`.
3. Redémarrer l'add-on openWakeWord.
4. Assistant `Maison` → section mot d'activation en streaming → choisir
   `hey_maizon`. Il n'apparaît PAS dans un sélecteur de wake word de la fiche
   ESPHome : celui-là sert aux modèles microWakeWord embarqués, pas à notre
   cas (wake word détecté par HA).
5. Trop de faux déclenchements, ou pas assez : ré-entraîner avec plus
   d'échantillons ou une autre graphie ; un mot seul comme « Maison »
   déclenche trop souvent.

### 2.9 Déboguer côté HA

*Paramètres → Assistants vocaux → `Maison` → ⋮ → Débogage* (*Debug*) :
chaque run de la tablette y apparaît, avec l'audio reçu (à écouter : niveau
du micro, voix hachée = trames perdues), le texte reconnu, l'intention et
l'erreur éventuelle. À croiser avec les logs `voice:` de la tablette (§ 3).

## 3. Séquence de logs attendue (tag `voice`)

```
voice: Home Assistant abonné
voice: démarrage d'un run
voice: pipeline accepté, envoi du micro
bsp:   codec 16000 Hz en N us (ESP_OK)
voice: audio 30 s : ~937 trames envoyées, 0 perdues     (toutes les 30 s)
voice: wake word
voice: compris : "ferme les volets à l'étage"
voice: réponse : "..."
voice: fin du run
voice: démarrage d'un run                               (relance immédiate)
```

Côté API (tag du serveur ESPHome) : `<ip>: voice assistant subscribed`.

| Symptôme | Piste |
|---|---|
| Pas d'`abonné` | Pas d'entité satellite côté HA → recharger l'intégration ; ou `voice assistant already held by` (deux clients HA). |
| `HA a refusé le démarrage du pipeline` en boucle | Pipeline non choisi sur le satellite ; ou `HA asked for UDP audio` (non supporté). Les relances s'espacent jusqu'à 60 s. |
| `erreur HA wake-provider-missing` / `wake-engine-missing` | Pas de moteur de wake word dans le pipeline. L'assistant s'arrête (pas de relance) jusqu'à toggle du switch ou reconnexion HA. |
| Trames `perdues` > 0 | Socket non inscriptible (Wi-Fi). Quelques-unes OK, beaucoup = wake word sourd. |
| Trames envoyées ≪ 937 | Lecture micro lente ou bascule refusée ; regarder les lignes `codec`. |
| Audio part mais pas de `wake word` | HA : *Paramètres → Assistants vocaux → pipeline → ⋮ → Débogage* : écouter l'audio reçu (gain micro, 16 kHz correct ?). |
| `arrêt du run (voie occupée ou désactivé)` | Normal sur sonnerie, appel, caméra, OTA, ou switch OFF. Reprise 1 s après voie libre. |

## 4. Non-régression sonnette (le plus important)

Assistant ON, en streaming :

- [ ] Sonner : sonnerie immédiate, pas de clic, log `codec 8000 Hz en N us` < 50 ms.
- [ ] Décrocher → appel bidirectionnel normal (8 kHz), micro coupé pour HA
      (icône micro disparue).
- [ ] Raccrocher → `démarrage d'un run` ~1 s après, icône revient.
- [ ] Ouvrir la caméra seule : pas de streaming pendant, reprise après.
- [ ] Bouton sonnette envoyé par HA toujours réactif pendant le streaming.

## 5. Fonctionnel

- [ ] Icône micro en haut à côté Wi-Fi/HA quand ça stream (peut mettre ~2 s).
- [ ] Bandeau bas : « Je vous écoute... » → texte compris → réponse / erreur, disparaît après 4 s.
- [ ] Wake word écran en veille → écran se rallume.
- [ ] « ferme les volets à l'étage » → volets ferment.
- [ ] « je vais me coucher » → scène.
- [ ] Switch OFF (tablette et HA) → plus d'icône, plus de streaming ; état
      synchro HA jusqu'à 30 s de retard (connu).

## 6. CPU

Comparer assistant ON vs OFF, sur la page météo puis pendant un appel vidéo :
lignes `CPU:` / `MJPEG` du log, ou les capteurs CPU core 0/1 de l'appareil
dans l'historique HA. Rien de mesuré pour l'instant (Noise à 32 Ko/s : coût
inconnu).

## Défauts connus (non bloquants, pas corrigés)

- Événement d'abonnement perdu si file pleine → assistant coupé jusqu'à reconnexion HA.
- Après erreur/fin de run, boucle API à 20 ms au lieu de 100 ms ; pas de stop envoyé à HA.
- `mic_ref_` lu entre tâches sans atomique, commentaire périmé.
- Reconfig horloge TX OK + RX KO : bascule pas retentée.
- `mic_session` ignore l'échec du retour à 8 kHz.
- « aucun texte reconnu » affiché en rouge ; texte coupé possible au milieu d'un caractère accentué ; séparateur « : » commun FR/EN.
- `RUN_END` tardif non rattaché à un run précis.

## Après les tests

Ramener : résultat du test `[audio]` + durées `codec`, extrait de log d'un run
complet, ce qui a cassé. Ensuite : corriger, PR, ou merge.
