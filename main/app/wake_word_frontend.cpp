#include "app/wake_word_frontend.h"

namespace ww_frontend {

void fill_config(FrontendConfig *c) {
  FrontendFillConfigWithDefaults(c);
  c->window.size_ms = 30;
  c->window.step_size_ms = 10;
  c->filterbank.num_channels = 40;
  c->filterbank.lower_band_limit = 125.0f;
  c->filterbank.upper_band_limit = 7500.0f;
  c->noise_reduction.smoothing_bits = 10;
  c->noise_reduction.even_smoothing = 0.025f;
  c->noise_reduction.odd_smoothing = 0.06f;
  c->noise_reduction.min_signal_remaining = 0.05f;
  c->pcan_gain_control.enable_pcan = 1;
  c->pcan_gain_control.strength = 0.95f;
  c->pcan_gain_control.offset = 80.0f;
  c->pcan_gain_control.gain_bits = 21;
  c->log_scale.enable_log = 1;
  c->log_scale.scale_shift = 6;
}

} // namespace ww_frontend
