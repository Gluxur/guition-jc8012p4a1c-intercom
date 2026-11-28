# Handoff — tests carte de l'assistant vocal (soir du 2026-11-28)

Branche `feat/voice-assistant` (basée sur `feat/ui-screenshots`, pas `main`),
rien de poussé. Firmware compilé sans warning, 314/314 tests host verts.
**Rien n'a encore tourné sur le silicium.**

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

## 2. Config Home Assistant

Détail dans `docs/server-setup.md`. Résumé :

1. Tablette : *Configuration → Assistant vocal* ON (ou switch **Voice
   assistant** sur la fiche de l'appareil, catégorie configuration). Défaut OFF.
2. HA doit faire apparaître une entité **Assist satellite**. Sinon : recharger
   l'intégration ESPHome (les feature flags de DeviceInfo ne sont lus qu'à la
   connexion).
3. Pipeline FR : wake word openWakeWord (modèle custom « Hé Maison », ou pour
   un premier test un modèle fourni type `ok_nabu` pour valider la chaîne
   avant d'entraîner), STT Speech-to-Phrase (ou Whisper), TTS vide.
4. Choisir ce pipeline sur la page du satellite.
5. Commandes : floor « étage » avec les volets assignés ; automatisation à
   déclencheur **Phrase** `je vais me coucher` → scène.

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
