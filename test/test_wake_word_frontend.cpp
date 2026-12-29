// Features du microfrontend avec NOTRE configuration, comparées à celles de
// pymicro-features (le calcul utilisé par microWakeWord pour entraîner et
// évaluer ses modèles). Vecteurs : test/vectors/ww_frontend_*, générés par
// pymicro-features sur un chirp + bruit seedé, jamais par ce code. Un réglage
// faux (fenêtre, canaux, PCAN...) donne des features que le modèle n'a jamais
// vues : il ne détecte plus rien, sans aucune erreur.

#include <gtest/gtest.h>

#include <cstdio>
#include <vector>

#include "app/wake_word_frontend.h"

namespace {

std::vector<int16_t> load_pcm() {
  std::vector<int16_t> pcm;
  FILE *f = fopen(VECTOR_DIR "/ww_frontend_in.raw", "rb");
  if (f == nullptr) {
    return pcm;
  }
  int16_t s;
  while (fread(&s, sizeof s, 1, f) == 1) {
    pcm.push_back(s);
  }
  fclose(f);
  return pcm;
}

std::vector<std::vector<unsigned>> load_golden() {
  std::vector<std::vector<unsigned>> rows;
  FILE *f = fopen(VECTOR_DIR "/ww_frontend_golden.txt", "r");
  if (f == nullptr) {
    return rows;
  }
  std::vector<unsigned> row;
  unsigned v;
  int c;
  while (fscanf(f, "%u", &v) == 1) {
    row.push_back(v);
    while ((c = fgetc(f)) == ' ' || c == '\r') { // CRLF au checkout Windows
    }
    if (c == '\n' || c == EOF) {
      rows.push_back(row);
      row.clear();
    } else {
      ungetc(c, f);
    }
  }
  fclose(f);
  return rows;
}

TEST(WakeWordFrontend, MatchesPymicroFeatures) {
  const std::vector<int16_t> pcm = load_pcm();
  const std::vector<std::vector<unsigned>> golden = load_golden();
  ASSERT_EQ(pcm.size(), 32000u);
  ASSERT_EQ(golden.size(), 198u);

  FrontendConfig cfg;
  ww_frontend::fill_config(&cfg);
  FrontendState st;
  ASSERT_TRUE(FrontendPopulateState(&cfg, &st, 16000));

  std::vector<std::vector<unsigned>> got;
  for (size_t i = 0; i + 160 <= pcm.size(); i += 160) {
    const int16_t *p = pcm.data() + i;
    size_t left = 160;
    while (left > 0) {
      size_t used = 0;
      const FrontendOutput o = FrontendProcessSamples(&st, p, left, &used);
      p += used;
      left -= used;
      if (o.size > 0) {
        got.emplace_back(o.values, o.values + o.size);
      }
    }
  }
  FrontendFreeStateContents(&st);

  ASSERT_EQ(got.size(), golden.size());
  for (size_t k = 0; k < got.size(); k++) {
    ASSERT_EQ(got[k], golden[k]) << "trame " << k;
  }
}

TEST(WakeWordFrontend, FeatureScaleIsTheTrainingOne) {
  // 666 × 0,0390625 = 26,015625 : l'échelle du frontend d'entraînement.
  EXPECT_FLOAT_EQ(666 * ww_frontend::kFeatureScale, 26.015625f);
}

} // namespace
