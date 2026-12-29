// Tests du contournement du bug matériel PPA DIG-734 (cf. ppa_srm_quirk.h).
//
// Les valeurs attendues sont dérivées À LA MAIN de la formule du driver
// (ESP-IDF 5.4.4, components/esp_driver_ppa/src/ppa_srm.c:159-179) et de la
// géométrie réelle après rotation — jamais en exécutant l'implémentation
// testée, qui validerait aussi ses propres erreurs.
//
// Rappel de la formule, pour un flush LVGL (RGB565 -> RGB565, échelle 1:1) :
//   unité de sortie = 64 px de large (128 octets) x 16 lignes (macro-bloc SRM)
//   dernier bloc = (W % 64 ou 64) x (H % 16 ou 16) pixels
//   il doit valoir >= 1536 bits (FIFO 2D-DMA), soit >= 96 pixels en RGB565
// Le driver applique cette formule à (w, h) — la bande AVANT rotation — alors
// que la sortie réelle en 270° fait h de large et w de haut.

#include <gtest/gtest.h>

#include <utility>

#include "ppa_srm_quirk.h"

using bsp::ppa_quirk::kMaxSplitParts;
using bsp::ppa_quirk::rot270_band_stalls;
using bsp::ppa_quirk::rot270_split;
using bsp::ppa_quirk::rot270_split_cols;

namespace {

struct Split {
  std::uint32_t parts = 0;
  std::uint32_t heights[kMaxSplitParts] = {};

  std::uint32_t total() const {
    std::uint32_t sum = 0;
    for (std::uint32_t i = 0; i < parts; ++i) {
      sum += heights[i];
    }
    return sum;
  }
};

Split split_of(std::uint32_t w, std::uint32_t h) {
  Split s;
  s.parts = rot270_split(w, h, s.heights, kMaxSplitParts);
  return s;
}

// Même structure, `heights` contenant ici des largeurs.
Split cols_of(std::uint32_t w, std::uint32_t h) {
  Split s;
  s.parts = rot270_split_cols(w, h, s.heights, kMaxSplitParts);
  return s;
}

} // namespace

// La bande observée sur cible : bouton « Semaine/Mois » de la page Agenda
// (220x64 + bordure 1 px => aire invalidée 224x68).
//   sortie réelle  : 68 large x 224 haut -> dernier bloc (68%64)=4 x (224%16)=16
//                    -> 64 px < 96  => le contournement est NÉCESSAIRE
//   calcul driver  : 224 large x 68 haut -> (224%64)=32 x (68%16)=4
//                    -> 128 px >= 96 => le driver ne l'applique PAS
// => transaction sans fin, moteur SRM mort pour la session.
TEST(PpaSrmQuirk, ObservedAgendaBandStalls) {
  EXPECT_TRUE(rot270_band_stalls(224, 68));
}

TEST(PpaSrmQuirk, ObservedAgendaBandSplitsIntoSafeHalves) {
  const Split s = split_of(224, 68);
  ASSERT_EQ(s.parts, 2u);
  EXPECT_EQ(s.total(), 68u);
  EXPECT_FALSE(rot270_band_stalls(224, s.heights[0]));
  EXPECT_FALSE(rot270_band_stalls(224, s.heights[1]));
}

// Bandes vues en permanence sur les autres pages, qui n'ont jamais figé
// l'appareil : le contournement ne doit pas les découper.
TEST(PpaSrmQuirk, EverydayBandsAreLeftAlone) {
  // Repaint pleine largeur : 81920 o de draw buffer / (1280 px * 2 o) = 32 l.
  //   réel : 32 large x 1280 haut -> 32 x 16 = 512 >= 96
  EXPECT_FALSE(rot270_band_stalls(1280, 32));
  const Split s = split_of(1280, 32);
  EXPECT_EQ(s.parts, 1u); // une seule transaction, comme avant
  EXPECT_EQ(s.heights[0], 32u);
  // Étiquette d'horloge ~150x40 -> réel 40 x (150%16=6) = 240 >= 96
  EXPECT_FALSE(rot270_band_stalls(150, 40));
  // Barre de navigation 480x72 -> réel (72%64)=8 x (480%16)=16 = 128 >= 96
  EXPECT_FALSE(rot270_band_stalls(480, 72));
  // Bande minuscule : ni plus large qu'une unité, ni plus haute qu'un
  // macro-bloc -> le découpage en unités n'a pas lieu, aucun bloc résiduel.
  EXPECT_FALSE(rot270_band_stalls(16, 64));
}

// Le driver applique déjà le contournement (sa formule voit un petit bloc) :
// rien à faire de notre côté, même si la géométrie tournée en voit un aussi.
//   300x50 -> driver : (300%64)=44 x (50%16)=2 = 88 < 96 => bypass activé
TEST(PpaSrmQuirk, DriverAlreadyBypassesLeavesBandAlone) {
  EXPECT_FALSE(rot270_band_stalls(300, 50));
}

TEST(PpaSrmQuirk, DegenerateBands) {
  EXPECT_FALSE(rot270_band_stalls(0, 0));
  EXPECT_FALSE(rot270_band_stalls(224, 0));
  EXPECT_FALSE(rot270_band_stalls(0, 68));
  std::uint32_t heights[kMaxSplitParts] = {};
  EXPECT_EQ(rot270_split(0, 68, heights, kMaxSplitParts), 0u);
  EXPECT_EQ(rot270_split(224, 68, heights, 0), 0u);
  EXPECT_EQ(rot270_split(224, 68, nullptr, kMaxSplitParts), 0u);
}

// Propriété centrale, sur tout le domaine des bandes que LVGL peut émettre ici
// (largeur logique <= 1280, hauteur bornée par le draw buffer de 81920 o) :
// une découpe couvre exactement la bande et aucune de ses parts ne bloque.
TEST(PpaSrmQuirk, SplitCoversBandAndYieldsOnlySafeParts) {
  for (uint32_t w = 1; w <= 1280; ++w) {
    const uint32_t h_max = 81920u / (w * 2u);
    for (uint32_t h = 1; h <= h_max; ++h) {
      const Split s = split_of(w, h);
      if (s.parts == 0) {
        continue;
      }
      ASSERT_EQ(s.total(), h) << "bande " << w << "x" << h;
      for (uint32_t i = 0; i < s.parts; ++i) {
        ASSERT_GT(s.heights[i], 0u) << "bande " << w << "x" << h;
        ASSERT_FALSE(rot270_band_stalls(w, s.heights[i]))
            << "bande " << w << "x" << h << " part " << i;
      }
    }
  }
}

// Résidu assumé : certaines bandes n'ont AUCUNE découpe en hauteur sûre (leur
// plus petite sous-bande sûre dépasse la moitié de leur hauteur). Le flush les
// soumet telles quelles, avec un avertissement. Ce test borne le résidu pour
// qu'une régression du découpage se voie ; il vaut aussi documentation : le
// cas ne concerne pas les largeurs des bandes réellement émises ici.
TEST(PpaSrmQuirk, UnsplittableBandsStayMarginal) {
  uint32_t total = 0;
  uint32_t unsplittable = 0;
  for (uint32_t w = 1; w <= 1280; ++w) {
    const uint32_t h_max = 81920u / (w * 2u);
    for (uint32_t h = 1; h <= h_max; ++h) {
      ++total;
      if (split_of(w, h).parts == 0) {
        ++unsplittable;
      }
    }
  }
  EXPECT_LE(unsplittable * 50, total)
      << unsplittable << " bandes sans découpe sur " << total;
}

// Les largeurs des widgets réellement dessinés ici n'ont qu'une poignée de
// hauteurs dangereuses, toutes découpables — c'est ce qui explique que
// l'appareil ait fonctionné des mois avant que le bouton Semaine/Mois de
// l'Agenda ne tombe pile sur l'une d'elles (224x68).
TEST(PpaSrmQuirk, RealWidgetWidthsAreAlwaysSplittable) {
  for (uint32_t w : {224u, 480u, 800u, 1280u, 220u, 68u}) {
    uint32_t dangerous = 0;
    for (uint32_t h = 1; h <= 81920u / (w * 2u); ++h) {
      if (rot270_band_stalls(w, h)) {
        ++dangerous;
        ASSERT_NE(split_of(w, h).parts, 0u) << "bande " << w << "x" << h;
      }
    }
    EXPECT_LT(dangerous, 16u) << "largeur " << w;
  }
}

// Les bandes observées sur cible avant les gels du 26-28/11 (log « bande WxH
// sans découpe PPA sûre », puis « PPA SRM sans fin de transaction » à hh:mm:01,
// au redessin de l'heure). 754x43 :
//   sortie réelle : 43 large x 754 haut -> (43%64)=43 x (754%16)=2 = 86 < 96
//                   -> contournement NÉCESSAIRE
//   calcul driver : 754 large x 43 haut -> (754%64)=50 x (43%16)=11 = 550
//                   -> NON appliqué => bloque.
// En hauteur, une part h1 <= 43 garde 43 de large en sortie : 43 x rest(w,16)
// reste 86 ; seule issue, que le driver contourne lui-même, 50 x (h1%16) < 96,
// soit h1 dans {1, 17, 33} — impossible de faire 43 en 8 parts au plus.
// 753x43 : 43 x 1 = 43 < 96, driver 49 x 11 = 539 ; mêmes parts {1, 17, 33}.
// 306x44 : 44 x 2 = 88 < 96, driver 50 x 12 = 600 ; parts {1, 17, 33}.
TEST(PpaSrmQuirk, ObservedClockBandsStallWithoutRowSplit) {
  for (auto [w, h] : {std::pair{754u, 43u}, {753u, 43u}, {306u, 44u}}) {
    EXPECT_TRUE(rot270_band_stalls(w, h)) << w << "x" << h;
    EXPECT_EQ(split_of(w, h).parts, 0u) << w << "x" << h;
  }
}

// En largeur, une part w1 garde h de large en sortie et fait w1 de haut :
// 754x43 -> 377 + 377 : 43 x (377%16)=9 = 387 >= 96, sûres toutes deux.
// 753x43 -> 376 + 377 : 43 x 8 = 344 et 43 x 9 = 387.
// 306x44 -> 153 + 153 : 44 x 9 = 396.
TEST(PpaSrmQuirk, ObservedClockBandsSplitIntoSafeColumns) {
  const Split a = cols_of(754, 43);
  ASSERT_EQ(a.parts, 2u);
  EXPECT_EQ(a.heights[0], 377u);
  EXPECT_EQ(a.heights[1], 377u);
  const Split b = cols_of(753, 43);
  ASSERT_EQ(b.parts, 2u);
  EXPECT_EQ(b.heights[0], 376u);
  EXPECT_EQ(b.heights[1], 377u);
  const Split c = cols_of(306, 44);
  ASSERT_EQ(c.parts, 2u);
  EXPECT_EQ(c.heights[0], 153u);
  EXPECT_EQ(c.heights[1], 153u);
}

TEST(PpaSrmQuirk, SafeBandKeepsOneColumn) {
  const Split s = cols_of(1280, 32);
  ASSERT_EQ(s.parts, 1u);
  EXPECT_EQ(s.heights[0], 1280u);
}

TEST(PpaSrmQuirk, ColumnSplitDegenerate) {
  std::uint32_t widths[kMaxSplitParts];
  EXPECT_EQ(rot270_split_cols(0, 43, widths, kMaxSplitParts), 0u);
  EXPECT_EQ(rot270_split_cols(754, 0, widths, kMaxSplitParts), 0u);
  EXPECT_EQ(rot270_split_cols(754, 43, widths, 0), 0u);
  EXPECT_EQ(rot270_split_cols(754, 43, nullptr, kMaxSplitParts), 0u);
}

// Propriété : sur tout le domaine, une découpe en colonnes couvre exactement
// la largeur et aucune de ses parts ne bloque ; et toute bande qui bloque a une
// découpe, en lignes ou en colonnes — plus aucune n'est soumise « au risque ».
TEST(PpaSrmQuirk, EveryStallingBandHasRowOrColumnSplit) {
  for (uint32_t w = 1; w <= 1280; ++w) {
    const uint32_t h_max = 81920u / (w * 2u);
    for (uint32_t h = 1; h <= h_max; ++h) {
      const Split c = cols_of(w, h);
      if (c.parts != 0) {
        ASSERT_EQ(c.total(), w) << "bande " << w << "x" << h;
        for (uint32_t i = 0; i < c.parts; ++i) {
          ASSERT_GT(c.heights[i], 0u) << "bande " << w << "x" << h;
          ASSERT_FALSE(rot270_band_stalls(c.heights[i], h))
              << "bande " << w << "x" << h << " colonne " << i;
        }
      }
      if (rot270_band_stalls(w, h)) {
        ASSERT_TRUE(split_of(w, h).parts != 0 || c.parts != 0)
            << "bande " << w << "x" << h << " sans découpe";
      }
    }
  }
}

// Gel observé sur la beta.2 (28/11 18:51, log « sans fin de transaction (#1,
// bande 752x6) ») : un dernier bloc PILE à la profondeur de la FIFO bloque
// aussi. Sortie réelle 6 large x 752 haut -> (6%64)=6 x (752%16)=16 = 96 px =
// 1536 bits, pas < 1536 : ni le driver ni l'ancien modèle ne contournaient.
// Le seuil matériel est donc inclusif (<=), celui du driver reste strict (<).
//   calcul driver  : 752 large x 6 haut -> 48 x 6 = 288 px >= 96 -> pas de
//                    contournement => bloque.
// Seule part en hauteur que le driver contourne lui-même : 48 x h1 < 96, soit
// h1 = 1 ; découpe = six lignes de 1.
TEST(PpaSrmQuirk, ObservedBandAtFifoBoundaryStalls) {
  EXPECT_TRUE(rot270_band_stalls(752, 6));
  const Split s = split_of(752, 6);
  ASSERT_EQ(s.parts, 6u);
  for (uint32_t i = 0; i < s.parts; ++i) {
    EXPECT_EQ(s.heights[i], 1u);
  }
}

// La bande soumise juste après, restée bloquée derrière : sûre en elle-même.
// Sortie 66 x 417 -> (66%64)=2 x (417%16)=1 = 2 px : contournement nécessaire ;
// driver 417 x 66 -> (417%64)=33 x (66%16)=2 = 66 < 96 : il l'applique.
TEST(PpaSrmQuirk, BandQueuedBehindTheStallIsSafe) {
  EXPECT_FALSE(rot270_band_stalls(417, 66));
}
