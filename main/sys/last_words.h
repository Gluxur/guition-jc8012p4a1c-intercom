#pragma once

#include <cstddef>

// Les dernières lignes de log avant un reset, conservées en mémoire LP
// (RTC_NOINIT) et recopiées dans le journal SD au démarrage suivant.
//
// Pourquoi : le 2026-11-29, trois resets logiciels (reset=SW) sans aucune
// cause dans le journal, pendant l'écoute continue de l'assistant vocal.
// Tous nos esp_restart() journalisent leur raison puis vident le ring SD ;
// une bibliothèque (esp_hosted, CONFIG_ESP_HOSTED_TRANSPORT_RESTART_ON_FAILURE)
// redémarre sans ce flush, et son message meurt dans le ring PSRAM. Les
// marqueurs crumb ne disent que l'étape, pas le message d'erreur.
namespace last_words {

// Depuis sd_log (sink de ligne), contexte de l'appelant du log : memcpy sous
// spinlock, rien d'autre. Ignoré tant que report_previous() n'a pas tourné,
// sinon les logs du boot écraseraient ceux d'avant le reset.
void capture(const char *line, size_t len);

// Une fois au boot, après sd_log::start() : journalise le contenu laissé par
// le démarrage précédent (sauf mise sous tension), le remet à zéro, puis
// active la capture.
void report_previous();

} // namespace last_words
