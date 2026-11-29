# Handoff — assistant vocal, suite (2026-11-29)

À lire en premier dans un contexte neuf. Le détail de la config HA pas à pas
reste dans `2026-11-28-voice-assistant-tests.md` (§ 2) ; ce fichier dit où on
en est et quoi faire ensuite.

## État

- Branche `feat/voice-assistant` (basée sur `feat/ui-screenshots`, pas
  `main`), poussée, propre. Dernier commit `b81d8b4`.
- Firmware publié : **v3.0.0-beta.5** (prerelease GitHub, 3 bins).
- Tests host verts (`test/`, dont `VoiceLevel`, `NoWakeWordRetriesAfterDelayWithoutFeedback`,
  sweep `EveryStallingBandHasRowOrColumnSplit`).
- HA remis dans son état d'origine (configuration.yaml, openWakeWord seuil 0.5,
  debug off, port 10400 fermé, File editor arrêté, enregistrements de debug
  supprimés).

## Prouvé sur la carte

| Point | Mesure |
|---|---|
| Bascule codec 8↔16 kHz | 9–10 ms |
| Flux micro → HA | 938 trames / 30 s, 0 perdue, niveau correct |
| Chaîne HA complète | un « Okay Nabu » Piper joué depuis un téléphone déclenche le bandeau |
| Écran figé (PPA SRM, DIG-734) | découpe lignes/colonnes + reboot net_wdt après 2 timeouts ; reboot observé une fois (bande 752x6) |

Pipeline HA de l'utilisateur : **`local stt and tts`** (faster-whisper fr,
Piper `fr_FR-tom-medium`, openWakeWord en mot d'activation streaming).

## Wake word

`okay_nabu` (openWakeWord) **ne reconnaît pas la voix de l'utilisateur**,
même au seuil 0.2 — vérifié en rejouant les enregistrements de debug HA
directement à openWakeWord via Wyoming. Le micro n'est pas en cause
(voix claire à la réécoute ; Piper détecté même à -35 dB et filtré à 700 Hz).
Cause probable : modèle entraîné sur des voix TTS anglaises.

**Ne pas chercher côté traitement audio du firmware.**

Prochaines étapes, dans l'ordre :

1. ✅ **`alexa` marche** (testé par l'utilisateur le 28 au soir, beta.5) :
   la voix de l'utilisateur déclenche bien avec ce modèle stock. Confirme
   que firmware + HA sont bons et que seul `okay_nabu` est en cause.
2. Valider les commandes avec `alexa`
   (« ferme les volets à l'étage », « je vais me coucher » → scène),
   cf. ancien handoff § 2.5–2.7.
3. Puis **entraîner « Hé Maison »** (ancien handoff § 2.8 ; graphie
   phonétique type `hey maizon`, écouter l'échantillon avant l'entraînement).
   Idéalement ajouter des enregistrements de la vraie voix de l'utilisateur.

Rappel debug HA : dans un run `pipeline_debug`, `wake_word-end` avec
`wake_word_output: {}` vide = **pas** de détection.

## Logs à lire (tag `voice`)

- « démarrage d'un run » → « pipeline accepté, envoi du micro » →
  (détection) « réponse : … » → « fin du run ».
- Toutes les 30 s : « audio 30 s : N trames envoyées, M perdues, niveau crête
  X dBFS, moyen Y dBFS ».
- `no_wake_word` : relance après délai, sans bandeau (corrigé en beta.5).
- Connexion HA : la carte envoie un ping après 60 s sans trafic entrant ;
  avant la beta.5, HA était coupé toutes les 150 s pendant l'écoute.

## Restant non testé (ancien handoff)

- § 4 non-régression sonnette pendant/après une écoute — **le plus important
  avant merge**.
- § 5 fonctionnel (coupure pendant appel vidéo, bouton/icône on-off).
- § 6 CPU.
- Défauts connus non bloquants : liste « Défauts connus » de l'ancien handoff,
  inchangée.

## Ménage

- SD : `2026-11-28.txt` (~300 Mo) supprimable maintenant (ce n'est plus le
  fichier ouvert ; FATFS `FS_LOCK=0` → ne jamais supprimer le log du jour).
- Couper le serveur de fichiers de la tablette une fois les logs récupérés.

## Outillage (pièges rencontrés)

- **Push / release** : le compte git par défaut prend un 403. Utiliser le
  token du compte `Gluxur` pour la commande seule :
  `GH_TOKEN=$(gh auth token -u Gluxur)` +
  `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push`.
  Release/push uniquement avec l'accord explicite de l'utilisateur.
- **Version embarquée** : `git describe` n'est lu qu'à la configuration CMake.
  Après un tag sur un commit déjà compilé : `idf.py reconfigure build`, puis
  vérifier la chaîne de version dans le `.bin`.
- **Accès HA depuis le PC** : token dans `D:\HomeAssistant\.mcp.json` (ne
  jamais l'afficher). WebSocket/REST + File editor (ingress) pour les
  fichiers ; Git Bash : préfixer `MSYS_NO_PATHCONV=1`. Tout remettre en état
  après.

## Fin de chantier

Une fois wake word + § 4 validés : beta suivante ou release, puis PR de
`feat/voice-assistant` (attention à la base `feat/ui-screenshots`).

## Mise à jour 2026-11-29 matin

- `alexa` déclenche bien ; c'est la **transcription** qui échouait : Whisper
  (`model: auto`, VM CPU) inventait des phrases (« Je vous remercie… ») ou ne
  rendait rien.
- **DNS** : AdGuard (sur HA, DNS primaire de HA et du réseau) avait pour seul
  amont Quad9, injoignable ici (DoH 403, DoT EOF, 9.9.9.9 timeout) → REFUSED
  pour tout le monde. Passé à `https://cloudflare-dns.com/dns-query` + fallback
  Freebox `192.168.1.254`.
- **Speech-to-Phrase** démarré, modèle fr entraîné, intégration Wyoming
  ajoutée, pipeline `local stt and tts` → `stt.speech_to_phrase` (Whisper
  reste installé). Sauvegardes : `adguard_dns_before.json`,
  `pipeline_before.json` dans le scratchpad de la session (temporaire).
- 1er essai Speech-to-Phrase : « allume lumière tv » (entité `lumiere tv`
  exposée) avec un dessin animé en fond → VAD ouvert 9 s, rien reconnu.
- **v3.0.0-beta.6** : la tablette envoie `audio_settings` (bruit 2, gain auto
  31 dBFS, volume 1.0) à chaque run. À tester **au calme** d'abord.
- Si le bruit télé reste bloquant : automatisation qui baisse la télé sur
  détection du wake word.

## Mise à jour 2026-11-29 midi

- Wake word : rejoués à openWakeWord (port 10400 ouvert puis refermé), les
  passages ratés le restent → contenu audio, pas transport ni HA. Pas de
  saturation sur l'écoute ratée. Extraits à écouter par l'utilisateur
  (scratchpad `ecoute/`). Debug recording HA **encore actif** (à retirer :
  restaurer `conf.orig.yaml`, check_config, restart, vider
  `/share/assist_pipeline`, arrêter File editor).
- Alias `lampe télé` ajouté à `light.wifiplug2` (nom « TV » en conflit avec
  `light.tv` non exposé) ; renommage proposé, pas fait.
- **Resets SW inexpliqués** : 07:42, 09:46, 12:21 le 29 (contre ~1 / 2 jours
  avant), pendant l'écoute continue. Aucun de nos `esp_restart()` (tous
  journalisent + flush). Suspect : esp_hosted
  (`CONFIG_ESP_HOSTED_TRANSPORT_RESTART_ON_FAILURE=y`), co-proc C6 en 2.3.0 vs
  host 2.12.0 (warning « Upgrade co-proc to avoid RPC timeouts »).
- **v3.0.0-beta.7** : `last_words` — 3 Ko de log en mémoire LP (RTC_NOINIT),
  recopiés après le bandeau BOOT au démarrage suivant (`last_words: > …`). Au
  prochain reset, lire ces lignes pour confirmer la cause. Si c'est esp_hosted :
  mise à jour du firmware C6 (à préparer à part).
- Utilisateur ne veut PAS la restauration de page après reboot pour l'instant
  (il veut voir quand ça reboote).

## Mise à jour 2026-11-29 après-midi

- **Cause des resets trouvée (beta.7, boot #361)** : `sdmmc_send_cmd returned 0x107` → `H_SDIO_DRV: Unrecoverable host sdio state` → esp_hosted redémarre l'hôte. esp_hosted inchangé (2.12.13) depuis le début : le bump 2ce4360 (esp_wifi_remote 1.6.3→1.6.5) n'est pas en cause a priori. Fréquence ~1/jour avant l'assistant vocal, toutes les 1–2 h depuis le streaming micro continu.
- **beta.8** : horloge SDIO 40 → 20 MHz (`sdkconfig` + `sdkconfig.defaults`, note dans hardware-notes). À valider : plus de reset sur 3–4 h d'écoute, et lignes `MJPEG … Ko/s` pendant un appel ≈ 1 Mo/s comme avant. Si ça redémarre encore : mise à jour du firmware C6 (2.3.0 → 2.12).
- **Wake word "alexa", scores openWakeWord local (onnx, seuil 0,5)** sur les extraits validés à l'oreille : 1 (Alexa) 0,995 ; 2 (Alexa) 0,19 ; 3 (Alexa) 0,12 ; 4 (rien, TV) 0,68. Aucun seuil ne marche → entraîner « Hé Maison » avec la voix de l'utilisateur. Script : `scratchpad/oww_score.py`.
