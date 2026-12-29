# Sources groupées par dossier (app = logique applicative, ui = écrans LVGL,
# net = réseau, media = codecs/son, sys = services système). INCLUDE_DIRS reste
# "." : les inclusions inter-dossiers sont qualifiées ("ui/ui.h", "net/…") pour
# que la couche d'appartenance d'un header soit visible au point d'inclusion.
idf_component_register(
    SRCS "main.cpp"
         "app/audio_pipeline.cpp"
         "app/call_history.cpp"
         "app/call_log_parse.cpp"
         "app/camera_session.cpp"
         "app/ephemeris.cpp"
         "app/ha_api.cpp"
         "app/mic_session.cpp"
         "app/motion_detect.cpp"
         "app/pet.cpp"
         "app/pet_anim.cpp"
         "app/pet_demo.cpp"
         "app/pet_mood.cpp"
         "app/pet_pack.cpp"
         "app/pet_pack_parse.cpp"
         "app/gate.cpp"
         "app/gate_logic.cpp"
         "app/ha_entity_id.cpp"
         "app/presence.cpp"
         "app/screenshot.cpp"
         "app/video_mjpeg.cpp"
         "app/voice_assist.cpp"
         "app/voice_assist_logic.cpp"
         "app/wake_word.cpp"
         "app/wake_word_frontend.cpp"
         "app/wake_word_logic.cpp"
         "app/ww_capture.cpp"
         "ui/gate_style.cpp"
         "ui/ui.cpp"
         "ui/ui_agenda.cpp"
         "ui/ui_call_viewer.cpp"
         "ui/ui_calls.cpp"
         "ui/ui_camera_v2.cpp"
         "ui/ui_mic.cpp"
         "ui/ui_pet.cpp"
         "ui/ui_sdlog.cpp"
         "ui/ui_settings.cpp"
         "ui/theme.cpp"
         "ui/ui_stats.cpp"
         "ui/ui_usb.cpp"
         "ui/ui_voice.cpp"
         "ui/ui_weather_v3.cpp"
         "ui/lottie_frames.cpp"
         "ui/premul_blend.cpp"
         "net/esphome_api.cpp"
         "net/esphome_frame.cpp"
         "net/esphome_pb.cpp"
         "net/esphome_voice_pb.cpp"
         "net/file_path.cpp"
         "net/file_server.cpp"
         "net/gcal.cpp"
         "net/gcal_parse.cpp"
         "net/github_release.cpp"
         "net/mjpeg_client.cpp"
         "net/noise_nnpsk0.cpp"
         "net/signaling.cpp"
         "net/weather.cpp"
         "net/weather_parse.cpp"
         "net/wifi_net.cpp"
         "media/aec.cpp"
         "media/half_duplex.cpp"
         "media/g711.cpp"
         "media/ringtone.cpp"
         "media/ringtone_sd.cpp"
         "media/wav_parse.cpp"
         "sys/bmp_header.cpp"
         "sys/crumb.cpp"
         "sys/last_words.cpp"
         "sys/panic_note.cpp"
         "sys/tail_ring.cpp"
         "sys/dbg_log.cpp"
         "sys/i18n.cpp"
         "sys/net_wdt.cpp"
         "sys/ota_ctrl.cpp"
         "sys/ota_image_check.cpp"
         "sys/prefs.cpp"
         "sys/sd_image.cpp"
         "sys/sd_log.cpp"
         "sys/settings.cpp"
         "sys/sys_stats.cpp"
         "sys/usb_msc.cpp"
         "fonts/montserrat_fr_16.c"
         "fonts/montserrat_fr_24.c"
         "fonts/montserrat_fr_36.c"
         "fonts/montserrat_fr_64.c"
         "fonts/montserrat_fr_96.c"
         "fonts/montserrat_fr_112.c"
        "fonts/montserrat_fr_144.c"
         "fonts/icons_fa_56.c"
    INCLUDE_DIRS "."
    # Page unique du serveur de fichiers (net/file_server.cpp) : servie telle
    # quelle sur "/", d'où les symboles _binary_index_html_start/_end.
    EMBED_FILES "web/index.html"
                "images/weather_icons_lottie/clear-day.json"
                "images/weather_icons_lottie/clear-night.json"
                "images/weather_icons_lottie/partly-cloudy-day.json"
                "images/weather_icons_lottie/cloudy.json"
                "images/weather_icons_lottie/fog.json"
                "images/weather_icons_lottie/rain.json"
                "images/weather_icons_lottie/extreme-rain.json"
                "images/weather_icons_lottie/snow.json"
                "images/weather_icons_lottie/sleet.json"
                "images/weather_icons_lottie/hail.json"
                "images/weather_icons_lottie/thunderstorms.json"
                "images/weather_icons_lottie/thunderstorms-rain.json"
                "images/weather_icons_lottie/wind.json"
                "images/weather_icons_lottie/tornado.json"
                # Wake word intégré (app/wake_word.cpp) : esphome/micro-wake-word-models
                # v2, Apache-2.0 (models/LICENSE, models/NOTICE).
                "models/alexa.tflite"
                "models/alexa.json"
    # espressif__cjson : ex-composant `json` d'ESP-IDF, retiré en 6.0 et déplacé
    # vers le registre. Il s'enregistre sous son nom de dossier, d'où le préfixe.
    REQUIRES log espressif__cjson esp_wifi esp_event esp_netif nvs_flash esp_http_client
             esp_http_server
             espressif__esp_peer bsp esp_mm esp_driver_jpeg mbedtls app_update
             esp_https_ota esp_app_format fatfs espressif__esp_tinyusb
             espressif__esp-sr espressif__mdns
             espressif__esp-tflite-micro esphome__esp-micro-speech-features)

# sys/panic_note.cpp enveloppe le gestionnaire de panic d'ESP-IDF pour garder
# la cause en mémoire LP : le panic n'écrit que sur l'UART, absente en service.
target_link_libraries(${COMPONENT_LIB} INTERFACE "-Wl,--wrap=esp_panic_handler")

# FFT flottantes de dl_fft (utilisées par l'AEC d'esp-sr) : leurs versions
# assembleur P4 ont des boucles matérielles (esp.lp.setup) mal alignées et
# finies par une instruction compressée. Avant la révision v3 de la puce, une
# interruption tombant sur la frontière d'une telle boucle corrompt son
# compteur : boucle infinie, cause très probable des gels en appel avec AEC
# (reset=WDT, 2026-11-25). Défaut confirmé par Espressif (esp-idf#19025), pas
# corrigée dans dl_fft 0.8.1. On redirige vers les versions C de la même
# bibliothèque (mêmes tables, même signature), sans toucher au composant géré.
# À retirer quand check_hwloop_rules.py (cf. CI) passe sans.
foreach(fft dl_fft2r_fc32 dl_ifft2r_fc32 dl_fft4r_fc32 dl_ifft4r_fc32)
    target_link_libraries(${COMPONENT_LIB} INTERFACE
        "-Wl,--undefined=${fft}_ansi"
        "-Wl,--wrap=${fft}_arp4_"
        "-Wl,--defsym=__wrap_${fft}_arp4_=${fft}_ansi")
endforeach()
