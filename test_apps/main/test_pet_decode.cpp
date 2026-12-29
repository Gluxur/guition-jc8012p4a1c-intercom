// NON enregistré dans CMakeLists.txt : video_mjpeg.cpp dépend de ui/net/sys du
// firmware, que test_apps (projet IDF indépendant, sans esp_peer) ne peut pas
// lier — l'édition de liens échoue sur video_mjpeg::decode_frame & co. Le
// fichier compile (vérifié) ; il suffit de l'ajouter à SRCS, avec
// INCLUDE_DIRS "../../main" et EMBED_FILES "vectors/pet_red_640.jpg", une fois
// le décodage extrait dans un module sans dépendance applicative.
#include "app/video_mjpeg.h"
#include "unity.h"

#include <cstring>

// Vecteur fait avec sharp (pas avec le firmware) : 640x640 uni #ff0000.
extern const uint8_t kRedStart[] asm("_binary_pet_red_640_jpg_start");
extern const uint8_t kRedEnd[] asm("_binary_pet_red_640_jpg_end");

namespace {

// Sonde de streaming pilotable : c'est la couture réelle de video_mjpeg
// (StreamingProbe passée à init), la même qu'en production avec
// camera_session::active.
bool s_streaming = false;
bool probe() { return s_streaming; }

// init() recrée le moteur matériel à chaque appel : une seule fois.
void init_once() {
  static bool done = false;
  if (!done) {
    video_mjpeg::init(probe);
    done = true;
  }
}

constexpr size_t kBytes = 640 * 640 * 2;

int abs_i(int v) { return v < 0 ? -v : v; }

} // namespace

TEST_CASE("pet decode: JPEG rouge -> RGB565 0xF800 (little-endian, pas d'octets inversés)",
          "[pet]") {
  // Le moteur de video_mjpeg est distinct de celui de tst:: : on l'arme ici
  // avec la sonde de test.
  init_once();
  s_streaming = false;

  size_t got = 0;
  uint8_t *dst = video_mjpeg::alloc_frame(kBytes, &got);
  TEST_ASSERT_NOT_NULL(dst);
  TEST_ASSERT_GREATER_OR_EQUAL(kBytes, got);

  const size_t len = static_cast<size_t>(kRedEnd - kRedStart);
  TEST_ASSERT_TRUE(video_mjpeg::decode_frame(kRedStart, len, 640, 640, dst, got));

  uint16_t px;
  memcpy(&px, dst + (320 * 640 + 320) * 2, sizeof(px));
  // Rouge pur : R5=31, G6=0, B5=0. Des octets inversés donneraient 0x00F8
  // (bleu à l'écran, vu sur la tablette avec l'ordre RGB du driver).
  TEST_ASSERT_TRUE(abs_i(((px >> 11) & 0x1F) - 31) <= 1);
  TEST_ASSERT_TRUE(abs_i(((px >> 5) & 0x3F) - 0) <= 1);
  TEST_ASSERT_TRUE(abs_i((px & 0x1F) - 0) <= 1);

  video_mjpeg::free_frame(dst);
}

TEST_CASE("pet decode: refuse pendant une session", "[pet]") {
  init_once();
  size_t got = 0;
  uint8_t *dst = video_mjpeg::alloc_frame(kBytes, &got);
  TEST_ASSERT_NOT_NULL(dst);

  s_streaming = true;
  const size_t len = static_cast<size_t>(kRedEnd - kRedStart);
  TEST_ASSERT_FALSE(video_mjpeg::decode_frame(kRedStart, len, 640, 640, dst, got));
  s_streaming = false;

  video_mjpeg::free_frame(dst);
}
