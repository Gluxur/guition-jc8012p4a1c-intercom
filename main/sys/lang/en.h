#pragma once

// English — interface texts. Same keys as fr.h: the compiler refuses a missing
// or duplicated key, and a printf conversion that differs from French (cf.
// sys/i18n.cpp).
//
// Inclus seulement par sys/i18n.cpp. Pas de LV_SYMBOL_* ici (cf. sys/i18n.h).
#include "sys/lang/lang_types.h"

namespace i18n::lang_en {

using detail::Entry;
using S = Str;

inline constexpr Entry kStrings[] = {
    // --- Commun
    {S::kClose, "Close"},
    {S::kBack, "Back"},
    {S::kLoading, "Loading..."},
    {S::kCancel, "Cancel"},
    // --- Accueil
    {S::kHomeGate, "Gate"},
    {S::kHomeCamera, "Camera"},
    {S::kHomeWeather, "Weather"},
    {S::kHomeCalendar, "Calendar"},
    {S::kHomeCalls, "Calls"},
    {S::kHomeSettings, "Settings"},
    {S::kHomeScreenOff, "Screen off"},
    {S::kHomePet, "Pet"},
    // --- Portail
    {S::kGateSetUpInHa, "set it up in HA"},
    {S::kGateUnavailable, "Gate unavailable"},
    {S::kGateUnavailableShort, "Unavailable"},
    {S::kGateFailed, "Gate failed"},
    {S::kGateFailedShort, "Failed"},
    {S::kGateOpen, "Open the gate"},
    {S::kGateOpenShort, "Open"},
    {S::kGateClose, "Close the gate"},
    {S::kGateStop, "Stop"},
    // --- Caméra et session vidéo
    {S::kCamSignalingRetryN, "go2rtc signaling failed\nretry #%d..."},
    {S::kCamSignalingBusy, "go2rtc signaling busy"},
    {S::kCamSignalingRetrying, "go2rtc signaling failed\nretrying..."},
    {S::kCamPreviousSessionStuck, "Previous session stuck\nTry again"},
    {S::kCamWebrtcOpenError, "WebRTC open error"},
    {S::kCamTaskAllocError, "Task memory allocation error"},
    {S::kCamVideoStartError, "Video start error"},
    {S::kCamStreamLost, "Video stream lost\nReconnecting..."},
    {S::kCamMicOff, "Mic off"},
    {S::kCamLive, "Live"},
    {S::kCamLiveMinutesFmt, "%s  Live · %ld min"},
    {S::kCamHangUp, "Hang up"},
    {S::kCamAnswer, "Answer"},
    {S::kCamConnecting, "Connecting to the camera..."},
    // --- Sonnerie et fichiers WAV
    {S::kRingBuiltIn, "built-in ringtone"},
    {S::kRingFileMissingFmt, "%s missing - built-in ringtone"},
    {S::kRingFileUnreadableFmt, "%s unreadable - built-in ringtone"},
    {S::kRingFileRejectedFmt, "%s rejected: %s"},
    {S::kRingFileTooBigFmt, "%s too big - built-in ringtone"},
    {S::kRingFileCutFmt, "%s: cut at 30 s"},
    {S::kWavTruncated, "truncated file"},
    {S::kWavNotRiff, "not a RIFF file"},
    {S::kWavNotWave, "RIFF but not WAVE"},
    {S::kWavNoFmt, "missing fmt chunk"},
    {S::kWavNotPcm16, "16-bit PCM required"},
    {S::kWavBadRate, "8000 Hz required"},
    {S::kWavNotMono, "mono required"},
    {S::kWavNoData, "data chunk missing or empty"},
    {S::kWavUnknown, "unknown error"},
    // --- Météo
    {S::kWeatherOngoingFmt, "Ongoing — %s"},
    {S::kWeatherAllDayFmt, "All day — %s"},
    {S::kWeatherMoreFmt, "+%d more"},
    {S::kWeatherMissedManyFmt, "%lu missed calls"},
    {S::kWeatherMissedOneFmt, "%lu missed call"},
    {S::kWeatherMetaFmt, "Humidity %s     ·     Wind %s"},
    {S::kWeatherError, "Weather error"},
    {S::kWeatherToday, "TODAY"},
    {S::kWeatherView, "View"},
    {S::kWeatherNext, "NEXT"},
    {S::kWeatherSunny, "Sunny"},
    {S::kWeatherClearNight, "Clear sky"},
    {S::kWeatherPartlyCloudy, "Partly cloudy"},
    {S::kWeatherCloudy, "Cloudy"},
    {S::kWeatherFog, "Fog"},
    {S::kWeatherRainy, "Rain"},
    {S::kWeatherPouring, "Heavy rain"},
    {S::kWeatherSnowy, "Snow"},
    {S::kWeatherSnowyRainy, "Sleet"},
    {S::kWeatherHail, "Hail"},
    {S::kWeatherLightning, "Thunderstorms"},
    {S::kWeatherLightningRainy, "Stormy rain"},
    {S::kWeatherWindy, "Windy"},
    {S::kWeatherExceptional, "Extreme conditions"},
    // --- Agenda
    {S::kAgendaUntitled, "(untitled)"},
    {S::kAgendaMonth, "Month"},
    {S::kAgendaWeek, "Week"},
    // --- Appels
    {S::kCallsSnapshotUnavailable, "Snapshot unavailable"},
    {S::kCallsMissed, "Missed"},
    {S::kCallsAnswered, "Answered"},
    {S::kCallsViewPhoto, "View photo"},
    {S::kCallsNoPhoto, "No photo"},
    {S::kCallsNone, "No calls recorded"},
    {S::kCallsLogUnreadable, "Cannot read the call log"},
    // --- Configuration
    {S::kSettingsThemeOptions, "Classic (original)\nVice (sunset)"},
    {S::kSettingsEchoOptions,
     "Off\nLow cost (less CPU)\nHigh performance (less RAM)\n"
     "Half duplex (mic lowered while the visitor talks)"},
    {S::kSettingsRingInternal, "(built-in ringtone)"},
    {S::kSettingsRestart, "Restart"},
    {S::kSettingsLater, "Later"},
    {S::kSettingsRequired, "SSID and Server are required"},
    {S::kSettingsNvsFailed, "NVS write failed"},
    {S::kSettingsSaved, "Saved"},
    {S::kSettingsSavedTitle, "Settings saved"},
    {S::kSettingsSavedBody, "New settings only apply after a restart."},
    {S::kSettingsThemeTitle, "Theme changed"},
    {S::kSettingsThemeBody, "The new theme will show after a restart."},
    {S::kSettingsLangTitle, "Language changed"},
    {S::kSettingsLangBody, "The new language will show after a restart."},
    {S::kSettingsUnknownAddress, "unknown address"},
    {S::kSettingsRingStop, "Stop"},
    {S::kSettingsRingTest, "Test"},
    {S::kSettingsSave, "Save"},
    {S::kSettingsImmediateHint, "The settings below apply immediately."},
    {S::kSettingsBrightness, "Brightness"},
    {S::kSettingsDnd, "Do not disturb"},
    {S::kSettingsSdLog, "SD log"},
    {S::kSettingsRingVolume, "Ring volume"},
    {S::kSettingsRingFile, "Ringtone file"},
    {S::kSettingsEcho, "Echo cancellation"},
    {S::kSettingsPet, "Pet"},
    {S::kSettingsPetNone, "No pet on the card"},
    {S::kSettingsTheme, "Theme"},
    {S::kSettingsLanguage, "Language"},
    {S::kSettingsFileServer, "File server"},
    {S::kSettingsVoice, "Voice assistant"},
    {S::kSettingsWifiPassword, "Wi-Fi password"},
    {S::kSettingsServer, "Server (IP or name)"},
    {S::kSettingsFromNvs, "Settings loaded from NVS"},
    {S::kSettingsDefaults, "Compiled default values"},
    // --- Micro / Debug
    {S::kMicStopTune, "Stop tune"},
    {S::kMicTune, "Tune"},
    {S::kMicStopRing, "Stop ring"},
    {S::kMicRing, "Ring"},
    {S::kMicConnecting, "Connecting..."},
    {S::kMicConnected, "Connected"},
    {S::kMicFailed, "Failed"},
    {S::kMicSdpYes, "Camera SDP answer: yes"},
    {S::kMicSdpNo, "Camera SDP answer: no"},
    {S::kMicGainFmt, "Mic gain: %u%%"},
    {S::kMicTab, "Mic"},
    {S::kMicSdTab, "SD card"},
    {S::kMicGainZero, "Mic gain: 0%"},
    {S::kMicLevel, "Level"},
    // --- Journal SD et firmware
    {S::kSdFolderUnreadableFmt, "folder %s unreadable"},
    {S::kSdCannotOpen, "cannot open"},
    {S::kSdFormatBusy, "SD log busy: format cancelled"},
    {S::kSdFormatOk, "format OK"},
    {S::kSdFormatErrorFmt, "format: %s"},
    {S::kSdUsbEnterErrorFmt, "USB mode: %s"},
    {S::kSdUsbLeaveErrorFmt, "USB exit: %s"},
    {S::kSdRootUnreadableFmt, "root %s unreadable"},
    {S::kSdNoFirmware, "no .bin at the root of the card"},
    {S::kSdNotRemounted, "Card not remounted after USB mode - format it"},
    {S::kSdCardMissingFmt, "Card: missing (%s)"},
    {S::kSdCardErrorFmt, "Card: error (%s)"},
    {S::kSdMountedLostFmt,
     "Card mounted - %llu MB, %llu MB free - %s - %lu lines lost"},
    {S::kSdMountedFmt, "Card mounted - %llu MB, %llu MB free - %s"},
    {S::kSdReading, "Reading..."},
    {S::kSdFormatting, "Formatting..."},
    {S::kSdUsbModeTitle, "USB drive mode"},
    {S::kSdUsbConfirm,
     "Expose the SD card to the PC?\nThe doorbell is ignored in this mode."},
    {S::kSdUsbExpose, "Expose"},
    {S::kSdFormatTitle, "Format the card"},
    {S::kSdFormatConfirm,
     "Erase EVERYTHING on the card?\nThis cannot be undone."},
    {S::kSdErase, "Erase"},
    {S::kSdFwStarted, "Update started. Follow the OTA status."},
    {S::kSdFwTitle, "Update the firmware"},
    {S::kSdFwCurrentFmt, "Current version: %s"},
    {S::kUnitKb, "KB"},
    {S::kSdFwInvalid, "(not a firmware)"},
    {S::kSdUsbActive, "USB drive mode on: card unavailable."},
    {S::kSdNoPsram, "Not enough PSRAM for the viewer"},
    {S::kSdCardPending, "Card: ..."},
    {S::kSdPrev, "Prev"},
    {S::kSdNext, "Next"},
    {S::kSdRefresh, "Refresh"},
    {S::kSdFormat, "Format"},
    {S::kSdUsbDrive, "USB drive"},
    // --- Mode clé USB
    {S::kUsbHostConnected, "USB host: connected"},
    {S::kUsbHostNone, "USB host: none detected"},
    {S::kUsbInfo, "SD card available on the middle USB port."},
    {S::kUsbDoorbellIgnored, "Doorbell ignored while in this mode."},
    {S::kUsbFinish, "Finish"},
    // --- Home Assistant
    {S::kHaUpdateTitle, "Visiophone firmware"},
    {S::kHaEchoOff, "Off"},
    {S::kHaEchoLowCost, "Low cost"},
    {S::kHaEchoHighPerf, "High performance"},
    {S::kHaEchoHalfDuplex, "Half duplex"},
    {S::kHaEntScreen, "Screen"},
    {S::kHaEntDnd, "Do not disturb"},
    {S::kHaEntPage, "Displayed page"},
    {S::kHaEntEchoCancel, "Echo cancellation"},
    {S::kHaEntLanguage, "Language (after restart)"},
    {S::kHaEntRingVolume, "Ring volume"},
    {S::kHaEntSpeakerVolume, "Speaker volume"},
    {S::kHaEntMicGain, "Mic gain"},
    {S::kHaEntCamera, "Camera without ringing"},
    {S::kHaEntShowStats, "Statistics overlay"},
    {S::kHaEntSdLog, "SD card log"},
    {S::kHaEntFileServer, "File server"},
    {S::kHaEntVoice, "Voice assistant"},
    {S::kHaEntBetaChannel, "Beta updates"},
    {S::kHaEntRing, "Ring"},
    // --- Page animal (humeurs dans l'ordre de pet_mood::kIds)
    {S::kPetNoPack, "No pet on the SD card — copy the pets/ folder to the root"},
    {S::kPetNoAnim, "Animation missing or unreadable on the SD card — copy this pet's folder again"},
    {S::kPetDemo, "Demo"},
    {S::kPetDemoStop, "Stop"},
    {S::kPetMood0, "Brrr, I'm cold!"}, // shiver
    {S::kPetMood1, "I don't feel so good..."}, // sick
    {S::kPetMood2, "Help!"}, // panic
    {S::kPetMood3, "I'm worn out..."}, // tired
    {S::kPetMood4, "Come on, hurry up!"}, // impatient
    {S::kPetMood5, "Let's dance!"}, // dance
    {S::kPetMood6, "I'm soaking wet!"}, // soaked
    {S::kPetMood7, "It's hot in here!"}, // sweaty
    {S::kPetMood8, "Feeling peckish..."}, // snack
    {S::kPetMood9, "Phew, what a workout!"}, // out_of_breath
    {S::kPetMood10, "Movie time!"}, // popcorn
    {S::kPetMood11, "I miss you..."}, // homesick
    {S::kPetMood12, "The water's lovely!"}, // swimsuit
    {S::kPetMood13, "It's freezing out there!"}, // penguin
    {S::kPetMood14, "Ugh, I feel queasy..."}, // nauseous
    {S::kPetMood15, "Something's not right..."}, // worried
    {S::kPetMood16, "Hey, who's there?"}, // curious
    {S::kPetMood17, "Someone's at the door!"}, // excited
    {S::kPetMood18, "Someone came by..."}, // sad
    {S::kPetMood19, "Shh, do not disturb."}, // shush
    {S::kPetMood20, "Updating myself..."}, // building
    {S::kPetMood21, "My Wi-Fi is weak..."}, // lost
    {S::kPetMood22, "It's raining, take an umbrella!"}, // umbrella
    {S::kPetMood23, "Bundle up, it's freezing!"}, // beanie
    {S::kPetMood24, "What a sunny day!"}, // sunglasses
    {S::kPetMood25, "So windy!"}, // windswept
    {S::kPetMood26, "I'm scared of the storm..."}, // hiding
    {S::kPetMood27, "What a lovely sunset."}, // sunset
    {S::kPetMood28, "Zzz..."}, // asleep
    {S::kPetMood29, "Morning, sleep well?"}, // yawn
    {S::kPetMood30, "Coffee first!"}, // coffee
    {S::kPetMood31, "Christmas is coming!"}, // santa
    {S::kPetMood32, "Happy Halloween!"}, // pumpkin
    {S::kPetMood33, "Party time!"}, // party
    {S::kPetMood34, "Happy New Year!"}, // new_year
    {S::kPetMood35, "April fools!"}, // prankster
    {S::kPetMood36, "Lazy Sunday..."}, // lazy
    {S::kPetMood37, "Hello there!"}, // hello
    {S::kPetMood38, "I'm bored..."}, // bored
    {S::kPetMood39, "All is well!"}, // content
    {S::kVoiceListening, "Listening..."},
    {S::kVoiceDone, "Done"},
    {S::kVoiceError, "Assistant unavailable"},
    {S::kHaEntAckMissed, "Acknowledge missed calls"},
    {S::kHaEntReboot, "Restart"},
    {S::kHaEntOtaSd, "Update from SD card"},
    {S::kHaEntPresenceSnapshot, "Presence camera snapshot (SD)"},
    {S::kHaEntPresenceCaptures, "Snapshot on each detection (SD)"},
    {S::kHaEntScreenshot, "Screenshot (SD)"},
    {S::kHaEntScreenshotsAll, "Screenshots of every page (SD)"},
    {S::kHaEntRssi, "RSSI Wi-Fi"},
    {S::kHaEntIp, "IP address"},
    {S::kHaEntUptime, "Uptime"},
    {S::kHaEntPsram, "PSRAM used"},
    {S::kHaEntSramFree, "Free internal SRAM"},
    {S::kHaEntCpu0, "CPU load core 0"},
    {S::kHaEntCpu1, "CPU load core 1"},
    {S::kHaEntSdFree, "SD card free space"},
    {S::kHaEntMissedCalls, "Missed calls"},
    {S::kHaEntFwVersion, "Firmware version"},
    {S::kHaEntGateEntity, "Gate entity"},
    {S::kHaEntWeatherEntity, "Weather entity"},
    {S::kHaEntCalendarEntity, "Calendar entity"},
    {S::kHaEntPetMoodEntity, "Pet mood entity"},
    {S::kHaEntFirmware, "Firmware"},
    {S::kHaEntOtaStatus, "OTA status"},
    {S::kHaEntInCall, "Call in progress"},
    {S::kHaEntPresence, "Presence in front of the screen"},
};

// Agrégat positionnel (pas d'initialiseurs désignés : le projet de tests
// host compile en C++17).
inline constexpr detail::Language kLanguage = {
    "English",
    /* month_before_day */ true,
    /* weekday_long */ {
        "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday",
        "Saturday"
    },
    /* weekday_short */ {"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"},
    /* weekday_abbr */ {"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"},
    /* month_long */ {
        "January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"
    },
    /* month_short */ {
        "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct",
        "Nov", "Dec"
    },
};

} // namespace i18n::lang_en
