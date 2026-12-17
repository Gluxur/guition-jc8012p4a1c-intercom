#pragma once

// Français — textes de l'interface. Langue historique et langue par défaut.
// Les écrans Micro / Debug, journal SD et mode USB utilisent la police LVGL
// ASCII : leurs textes restent sans accent.
//
// Inclus seulement par sys/i18n.cpp. Pas de LV_SYMBOL_* ici (cf. sys/i18n.h).
#include "sys/lang/lang_types.h"

namespace i18n::lang_fr {

using detail::Entry;
using S = Str;

inline constexpr Entry kStrings[] = {
    // --- Commun
    {S::kClose, "Fermer"},
    {S::kBack, "Retour"},
    {S::kLoading, "Chargement..."},
    {S::kCancel, "Annuler"},
    // --- Accueil
    {S::kHomeGate, "Portail"},
    {S::kHomeCamera, "Caméra"},
    {S::kHomeWeather, "Météo"},
    {S::kHomeCalendar, "Agenda"},
    {S::kHomeCalls, "Appels"},
    {S::kHomeSettings, "Configuration"},
    {S::kHomeScreenOff, "Éteindre l'écran"},
    {S::kHomePet, "Animal"},
    // --- Portail
    {S::kGateSetUpInHa, "à configurer dans HA"},
    {S::kGateUnavailable, "Portail indisponible"},
    {S::kGateUnavailableShort, "Indisponible"},
    {S::kGateFailed, "Échec portail"},
    {S::kGateFailedShort, "Échec"},
    {S::kGateOpen, "Ouvrir le portail"},
    {S::kGateOpenShort, "Ouvrir"},
    {S::kGateClose, "Fermer le portail"},
    {S::kGateStop, "Arrêter"},
    // --- Caméra et session vidéo
    {S::kCamSignalingRetryN,
     "Échec de la signalisation go2rtc\nnouvel essai n°%d..."},
    {S::kCamSignalingBusy, "Signalisation go2rtc occupée"},
    {S::kCamSignalingRetrying,
     "Échec de la signalisation go2rtc\nnouvel essai..."},
    {S::kCamPreviousSessionStuck, "Session précédente bloquée\nRéessayez"},
    {S::kCamWebrtcOpenError, "Erreur ouverture WebRTC"},
    {S::kCamTaskAllocError, "Erreur allocation mémoire tâche"},
    {S::kCamVideoStartError, "Erreur démarrage vidéo"},
    {S::kCamStreamLost, "Flux vidéo perdu\nReconnexion en cours..."},
    {S::kCamMicOff, "Micro coupé"},
    {S::kCamLive, "En ligne"},
    {S::kCamLiveMinutesFmt, "%s  En ligne · %ld min"},
    {S::kCamHangUp, "Raccrocher"},
    {S::kCamAnswer, "Répondre"},
    {S::kCamConnecting, "Connexion à la caméra..."},
    // --- Sonnerie et fichiers WAV
    {S::kRingBuiltIn, "sonnerie interne"},
    {S::kRingFileMissingFmt, "%s absent - sonnerie interne"},
    {S::kRingFileUnreadableFmt, "%s illisible - sonnerie interne"},
    {S::kRingFileRejectedFmt, "%s rejeté : %s"},
    {S::kRingFileTooBigFmt, "%s trop lourd - sonnerie interne"},
    {S::kRingFileCutFmt, "%s : tronqué à 30 s"},
    {S::kWavTruncated, "fichier tronqué"},
    {S::kWavNotRiff, "pas un fichier RIFF"},
    {S::kWavNotWave, "RIFF mais pas WAVE"},
    {S::kWavNoFmt, "chunk fmt absent"},
    {S::kWavNotPcm16, "PCM 16 bits requis"},
    {S::kWavBadRate, "8000 Hz requis"},
    {S::kWavNotMono, "mono requis"},
    {S::kWavNoData, "chunk data absent ou vide"},
    {S::kWavUnknown, "erreur inconnue"},
    // --- Météo
    {S::kWeatherOngoingFmt, "En cours — %s"},
    {S::kWeatherAllDayFmt, "Toute la journée — %s"},
    {S::kWeatherMoreFmt, "+%d autres"},
    {S::kWeatherMissedManyFmt, "%lu appels manqués"},
    {S::kWeatherMissedOneFmt, "%lu appel manqué"},
    {S::kWeatherMetaFmt, "Humidité %s     ·     Vent %s"},
    {S::kWeatherError, "Erreur météo"},
    {S::kWeatherToday, "AUJOURD'HUI"},
    {S::kWeatherView, "Voir"},
    {S::kWeatherNext, "PROCHAIN"},
    {S::kWeatherSunny, "Ensoleillé"},
    {S::kWeatherClearNight, "Ciel dégagé"},
    {S::kWeatherPartlyCloudy, "Éclaircies"},
    {S::kWeatherCloudy, "Nuageux"},
    {S::kWeatherFog, "Brouillard"},
    {S::kWeatherRainy, "Pluie"},
    {S::kWeatherPouring, "Fortes pluies"},
    {S::kWeatherSnowy, "Neige"},
    {S::kWeatherSnowyRainy, "Pluie et neige"},
    {S::kWeatherHail, "Grêle"},
    {S::kWeatherLightning, "Orages"},
    {S::kWeatherLightningRainy, "Orages pluvieux"},
    {S::kWeatherWindy, "Venteux"},
    {S::kWeatherExceptional, "Conditions extrêmes"},
    // --- Agenda
    {S::kAgendaUntitled, "(sans titre)"},
    {S::kAgendaMonth, "Mois"},
    {S::kAgendaWeek, "Semaine"},
    // --- Appels
    {S::kCallsSnapshotUnavailable, "Capture indisponible"},
    {S::kCallsMissed, "Manqué"},
    {S::kCallsAnswered, "Répondu"},
    {S::kCallsViewPhoto, "Voir la photo"},
    {S::kCallsNoPhoto, "Pas de photo"},
    {S::kCallsNone, "Aucun appel enregistré"},
    {S::kCallsLogUnreadable, "Lecture du journal impossible"},
    // --- Configuration
    {S::kSettingsThemeOptions,
     "Classique (d'origine)\nVice (coucher de soleil)"},
    {S::kSettingsEchoOptions,
     "Désactivée\nÉconomique (moins de CPU)\nHaute performance (moins de RAM)\n"
     "Semi-duplex (micro baissé quand le visiteur parle)"},
    {S::kSettingsRingInternal, "(sonnerie interne)"},
    {S::kSettingsRestart, "Redémarrer"},
    {S::kSettingsLater, "Plus tard"},
    {S::kSettingsRequired, "SSID et Serveur sont obligatoires"},
    {S::kSettingsNvsFailed, "Echec de l'ecriture NVS"},
    {S::kSettingsSaved, "Enregistre"},
    {S::kSettingsSavedTitle, "Configuration enregistrée"},
    {S::kSettingsSavedBody,
     "Les nouveaux paramètres ne s'appliquent qu'au redémarrage."},
    {S::kSettingsThemeTitle, "Thème modifié"},
    {S::kSettingsThemeBody, "Le nouveau thème s'affichera au redémarrage."},
    {S::kSettingsLangTitle, "Langue modifiée"},
    {S::kSettingsLangBody, "La nouvelle langue s'affichera au redémarrage."},
    {S::kSettingsUnknownAddress, "adresse inconnue"},
    {S::kSettingsRingStop, "Stop"},
    {S::kSettingsRingTest, "Essai"},
    {S::kSettingsSave, "Enregistrer"},
    {S::kSettingsImmediateHint,
     "Les reglages ci-dessous s'appliquent immediatement."},
    {S::kSettingsBrightness, "Luminosité"},
    {S::kSettingsDnd, "Ne pas déranger"},
    {S::kSettingsSdLog, "Journal SD"},
    {S::kSettingsRingVolume, "Volume sonnerie"},
    {S::kSettingsRingFile, "Fichier sonnerie"},
    {S::kSettingsEcho, "Annulation d'écho"},
    {S::kSettingsPet, "Animal"},
    {S::kSettingsPetNone, "Aucun animal sur la carte"},
    {S::kSettingsTheme, "Thème"},
    {S::kSettingsLanguage, "Langue"},
    {S::kSettingsFileServer, "Serveur de fichiers"},
    {S::kSettingsVoice, "Assistant vocal"},
    {S::kSettingsWifiPassword, "Wi-Fi mot de passe"},
    {S::kSettingsServer, "Serveur (IP ou nom)"},
    {S::kSettingsFromNvs, "Configuration chargee depuis la NVS"},
    {S::kSettingsDefaults, "Valeurs par defaut compilees"},
    // --- Micro / Debug
    {S::kMicStopTune, "Stop melodie"},
    {S::kMicTune, "Melodie"},
    {S::kMicStopRing, "Stop sonnerie"},
    {S::kMicRing, "Sonnerie"},
    {S::kMicConnecting, "Connexion..."},
    {S::kMicConnected, "Connecte"},
    {S::kMicFailed, "Echec"},
    {S::kMicSdpYes, "Reponse SDP camera : oui"},
    {S::kMicSdpNo, "Reponse SDP camera : non"},
    {S::kMicGainFmt, "Gain micro : %u%%"},
    {S::kMicTab, "Micro"},
    {S::kMicSdTab, "Carte SD"},
    {S::kMicGainZero, "Gain micro : 0%"},
    {S::kMicLevel, "Niveau"},
    // --- Journal SD et firmware
    {S::kSdFolderUnreadableFmt, "dossier %s illisible"},
    {S::kSdCannotOpen, "ouverture impossible"},
    {S::kSdFormatBusy, "journal SD occupe : formatage annule"},
    {S::kSdFormatOk, "formatage OK"},
    {S::kSdFormatErrorFmt, "formatage : %s"},
    {S::kSdUsbEnterErrorFmt, "mode USB : %s"},
    {S::kSdUsbLeaveErrorFmt, "sortie USB : %s"},
    {S::kSdRootUnreadableFmt, "racine %s illisible"},
    {S::kSdNoFirmware, "aucun .bin a la racine de la carte"},
    {S::kSdNotRemounted, "Carte non remontee apres le mode USB - formater"},
    {S::kSdCardMissingFmt, "Carte : absente (%s)"},
    {S::kSdCardErrorFmt, "Carte : erreur (%s)"},
    {S::kSdMountedLostFmt,
     "Carte montee - %llu Mo, %llu Mo libres - %s - %lu lignes perdues"},
    {S::kSdMountedFmt, "Carte montee - %llu Mo, %llu Mo libres - %s"},
    {S::kSdReading, "Lecture..."},
    {S::kSdFormatting, "Formatage en cours..."},
    {S::kSdUsbModeTitle, "Mode cle USB"},
    {S::kSdUsbConfirm,
     "Exposer la carte SD au PC ?\nLa sonnette sera ignoree pendant ce mode."},
    {S::kSdUsbExpose, "Exposer"},
    {S::kSdFormatTitle, "Formater la carte"},
    {S::kSdFormatConfirm,
     "Effacer TOUT le contenu de la carte ?\nCette action est irreversible."},
    {S::kSdErase, "Effacer"},
    {S::kSdFwStarted, "Mise a jour lancee. Suivre le statut OTA."},
    {S::kSdFwTitle, "Mettre a jour le firmware"},
    {S::kSdFwCurrentFmt, "Version actuelle : %s"},
    {S::kUnitKb, "Ko"},
    {S::kSdFwInvalid, "(pas un firmware)"},
    {S::kSdUsbActive, "Mode cle USB actif : carte indisponible."},
    {S::kSdNoPsram, "PSRAM insuffisante pour la visionneuse"},
    {S::kSdCardPending, "Carte : ..."},
    {S::kSdPrev, "Prec"},
    {S::kSdNext, "Suiv"},
    {S::kSdRefresh, "Actualiser"},
    {S::kSdFormat, "Formater"},
    {S::kSdUsbDrive, "Cle USB"},
    // --- Mode clé USB
    {S::kUsbHostConnected, "Hote USB : connecte"},
    {S::kUsbHostNone, "Hote USB : aucun hote detecte"},
    {S::kUsbInfo, "Carte SD accessible sur le port USB du milieu."},
    {S::kUsbDoorbellIgnored, "Sonnette ignoree pendant ce mode."},
    {S::kUsbFinish, "Terminer"},
    // --- Home Assistant
    {S::kHaUpdateTitle, "Firmware du visiophone"},
    {S::kHaEchoOff, "Desactivee"},
    {S::kHaEchoLowCost, "Economique"},
    {S::kHaEchoHighPerf, "Haute performance"},
    {S::kHaEchoHalfDuplex, "Semi-duplex"},
    {S::kHaEntScreen, "Ecran"},
    {S::kHaEntDnd, "Ne pas deranger"},
    {S::kHaEntPage, "Page affichee"},
    {S::kHaEntEchoCancel, "Annulation d'echo"},
    {S::kHaEntLanguage, "Langue (au redemarrage)"},
    {S::kHaEntRingVolume, "Volume sonnerie"},
    {S::kHaEntSpeakerVolume, "Volume haut-parleur"},
    {S::kHaEntMicGain, "Gain micro"},
    {S::kHaEntCamera, "Camera sans sonnerie"},
    {S::kHaEntShowStats, "Overlay statistiques"},
    {S::kHaEntSdLog, "Journal carte SD"},
    {S::kHaEntFileServer, "Serveur de fichiers"},
    {S::kHaEntVoice, "Assistant vocal"},
    {S::kHaEntBetaChannel, "Mises a jour beta"},
    {S::kHaEntRing, "Sonner"},
    // --- Page animal (humeurs dans l'ordre de pet_mood::kIds)
    {S::kPetNoPack, "Aucun animal sur la carte SD — copiez le dossier pets/ à la racine"},
    {S::kPetNoAnim, "Animation absente ou illisible sur la carte SD — recopiez le dossier de cet animal"},
    {S::kPetDemo, "Démo"},
    {S::kPetDemoStop, "Arrêter"},
    {S::kPetMood0, "Brrr, j'ai froid !"}, // shiver
    {S::kPetMood1, "Je ne me sens pas bien..."}, // sick
    {S::kPetMood2, "Au secours !"}, // panic
    {S::kPetMood3, "Je suis épuisé..."}, // tired
    {S::kPetMood4, "Alors, ça vient ?"}, // impatient
    {S::kPetMood5, "On danse !"}, // dance
    {S::kPetMood6, "Je suis trempé !"}, // soaked
    {S::kPetMood7, "Il fait chaud ici !"}, // sweaty
    {S::kPetMood8, "Un petit creux..."}, // snack
    {S::kPetMood9, "Pfiou, quel marathon !"}, // out_of_breath
    {S::kPetMood10, "C'est l'heure du film !"}, // popcorn
    {S::kPetMood11, "Vous me manquez..."}, // homesick
    {S::kPetMood12, "L'eau est bonne !"}, // swimsuit
    {S::kPetMood13, "Ça caille dehors !"}, // penguin
    {S::kPetMood14, "Beurk, ça ne va pas..."}, // nauseous
    {S::kPetMood15, "Quelque chose cloche..."}, // worried
    {S::kPetMood16, "Tiens, qui est là ?"}, // curious
    {S::kPetMood17, "Ça sonne !"}, // excited
    {S::kPetMood18, "Quelqu'un est passé..."}, // sad
    {S::kPetMood19, "Chut, on ne dérange pas."}, // shush
    {S::kPetMood20, "Je me mets à jour..."}, // building
    {S::kPetMood21, "Je capte mal le Wi-Fi..."}, // lost
    {S::kPetMood22, "Il pleut, prenez un parapluie !"}, // umbrella
    {S::kPetMood23, "Couvrez-vous, il gèle !"}, // beanie
    {S::kPetMood24, "Quel soleil !"}, // sunglasses
    {S::kPetMood25, "Quel vent !"}, // windswept
    {S::kPetMood26, "J'ai peur de l'orage..."}, // hiding
    {S::kPetMood27, "Joli coucher de soleil."}, // sunset
    {S::kPetMood28, "Zzz..."}, // asleep
    {S::kPetMood29, "Bonjour, bien dormi ?"}, // yawn
    {S::kPetMood30, "Un café pour démarrer !"}, // coffee
    {S::kPetMood31, "Bientôt Noël !"}, // santa
    {S::kPetMood32, "Joyeux Halloween !"}, // pumpkin
    {S::kPetMood33, "C'est la fête !"}, // party
    {S::kPetMood34, "Bonne année !"}, // new_year
    {S::kPetMood35, "Poisson d'avril !"}, // prankster
    {S::kPetMood36, "Dimanche tranquille..."}, // lazy
    {S::kPetMood37, "Coucou !"}, // hello
    {S::kPetMood38, "Je m'ennuie..."}, // bored
    {S::kPetMood39, "Tout va bien !"}, // content
    {S::kVoiceListening, "Je vous écoute..."},
    {S::kVoiceDone, "C'est fait"},
    {S::kVoiceError, "Assistant indisponible"},
    {S::kHaEntAckMissed, "Acquitter les appels manques"},
    {S::kHaEntReboot, "Redemarrer"},
    {S::kHaEntOtaSd, "Mettre a jour depuis la carte SD"},
    {S::kHaEntPresenceSnapshot, "Cliche camera de presence (SD)"},
    {S::kHaEntPresenceCaptures, "Cliche a chaque detection (SD)"},
    {S::kHaEntScreenshot, "Capture d'ecran (SD)"},
    {S::kHaEntScreenshotsAll, "Captures de toutes les pages (SD)"},
    {S::kHaEntRssi, "RSSI Wi-Fi"},
    {S::kHaEntIp, "Adresse IP"},
    {S::kHaEntUptime, "Duree de fonctionnement"},
    {S::kHaEntPsram, "PSRAM utilisee"},
    {S::kHaEntSramFree, "SRAM interne libre"},
    {S::kHaEntCpu0, "Charge CPU coeur 0"},
    {S::kHaEntCpu1, "Charge CPU coeur 1"},
    {S::kHaEntSdFree, "Espace libre carte SD"},
    {S::kHaEntMissedCalls, "Appels manques"},
    {S::kHaEntFwVersion, "Version du firmware"},
    {S::kHaEntGateEntity, "Entite portail"},
    {S::kHaEntWeatherEntity, "Entite meteo"},
    {S::kHaEntCalendarEntity, "Entite agenda"},
    {S::kHaEntPetMoodEntity, "Entité humeur animal"},
    {S::kHaEntFirmware, "Firmware"},
    {S::kHaEntOtaStatus, "Statut OTA"},
    {S::kHaEntInCall, "Appel en cours"},
    {S::kHaEntPresence, "Presence devant l'ecran"},
};

// Agrégat positionnel (pas d'initialiseurs désignés : le projet de tests
// host compile en C++17).
inline constexpr detail::Language kLanguage = {
    "Francais",
    /* month_before_day */ false,
    /* weekday_long */ {
        "Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi",
        "Samedi"
    },
    /* weekday_short */ {
        "dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."
    },
    /* weekday_abbr */ {"Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"},
    /* month_long */ {
        "janvier", "février", "mars", "avril", "mai", "juin", "juillet",
        "août", "septembre", "octobre", "novembre", "décembre"
    },
    /* month_short */ {
        "janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août",
        "sept.", "oct.", "nov.", "déc."
    },
};

} // namespace i18n::lang_fr
