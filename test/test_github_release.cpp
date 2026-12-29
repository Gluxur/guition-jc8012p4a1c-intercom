#include <gtest/gtest.h>

#include "net/github_release.h"

#include <cstring>
#include <string>

namespace {

constexpr const char *kRepo = "Gluxur/guition-jc8012p4a1c-intercom";
constexpr const char *kAsset = "esp32_p4_webrtc_cam.bin";

// Hand-written, shaped like GET /repos/{owner}/{repo}/releases/latest
// (fields the parser ignores kept so it is exercised against real noise).
std::string Fixture(const std::string &tag, const std::string &body,
                    const std::string &asset_url) {
  return std::string(R"({
  "url": "https://api.github.com/repos/Gluxur/guition-jc8012p4a1c-intercom/releases/1",
  "html_url": "https://github.com/Gluxur/guition-jc8012p4a1c-intercom/releases/tag/)") +
         tag + R"(",
  "id": 1, "draft": false, "prerelease": false,
  "tag_name": ")" + tag + R"(",
  "name": "release",
  "assets": [
    {"name": "bootloader.bin", "size": 21360,
     "browser_download_url": "https://github.com/Gluxur/guition-jc8012p4a1c-intercom/releases/download/)" +
         tag + R"(/bootloader.bin"},
    {"name": "esp32_p4_webrtc_cam.bin", "size": 3157296,
     "browser_download_url": ")" + asset_url + R"("}
  ],
  "body": ")" + body + R"("
})";
}

std::string Url(const std::string &tag) {
  return "https://github.com/Gluxur/guition-jc8012p4a1c-intercom/releases/download/" +
         tag + "/esp32_p4_webrtc_cam.bin";
}

} // namespace

TEST(GithubRelease, PicksAssetByName) {
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_latest(
      Fixture("v2.1.0", "notes", Url("v2.1.0")).c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.asset_url, Url("v2.1.0").c_str());
}

TEST(GithubRelease, ReadsTagAndHtmlUrl) {
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_latest(
      Fixture("v2.1.0", "notes", Url("v2.1.0")).c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.tag, "v2.1.0");
  EXPECT_STREQ(r.html_url,
               "https://github.com/Gluxur/guition-jc8012p4a1c-intercom/releases/tag/v2.1.0");
  EXPECT_STREQ(r.notes, "notes");
}

TEST(GithubRelease, RejectsForeignAssetUrl) {
  github_release::Release r = {};
  EXPECT_FALSE(github_release::parse_latest(
      Fixture("v2.1.0", "n",
              "https://github.com/evil/x/releases/download/v2.1.0/esp32_p4_webrtc_cam.bin")
          .c_str(),
      kRepo, kAsset, &r));
  EXPECT_FALSE(github_release::parse_latest(
      Fixture("v2.1.0", "n", "http://github.com/Gluxur/guition-jc8012p4a1c-intercom/releases/download/v2.1.0/esp32_p4_webrtc_cam.bin")
          .c_str(),
      kRepo, kAsset, &r));
}

TEST(GithubRelease, RejectsMissingAsset) {
  github_release::Release r = {};
  EXPECT_FALSE(github_release::parse_latest(
      Fixture("v2.1.0", "n", Url("v2.1.0")).c_str(), kRepo, "other.bin", &r));
}

TEST(GithubRelease, RejectsMissingTag) {
  github_release::Release r = {};
  EXPECT_FALSE(github_release::parse_latest(
      Fixture("", "n", Url("x")).c_str(), kRepo, kAsset, &r));
}

TEST(GithubRelease, RejectsNonReleaseJson) {
  github_release::Release r = {};
  EXPECT_FALSE(github_release::parse_latest(R"({"message":"Not Found"})", kRepo,
                                            kAsset, &r));
  EXPECT_FALSE(github_release::parse_latest("not json", kRepo, kAsset, &r));
  EXPECT_FALSE(github_release::parse_latest(nullptr, kRepo, kAsset, &r));
}

TEST(GithubRelease, StripsCarriageReturns) {
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_latest(
      Fixture("v2.1.0", "a\\r\\nb", Url("v2.1.0")).c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.notes, "a\nb");
}

TEST(GithubRelease, NotesCutOnUtf8Boundary) {
  github_release::Release r = {};
  // 254 ASCII bytes then U+00E9 (2 bytes, C3 A9): byte 255 would be the
  // first half of the character, so the cut must happen before it.
  const std::string body = std::string(254, 'a') + "\xC3\xA9" + "tail";
  ASSERT_TRUE(github_release::parse_latest(
      Fixture("v2.1.0", body, Url("v2.1.0")).c_str(), kRepo, kAsset, &r));
  EXPECT_EQ(strlen(r.notes), 254u);
  EXPECT_EQ(std::string(r.notes), std::string(254, 'a'));
}

namespace {

// Hand-written, shaped like GET /repos/{owner}/{repo}/releases?per_page=N:
// an array, newest first, drafts invisible to anonymous callers but handled.
std::string Entry(const std::string &tag, bool prerelease, bool draft,
                  const std::string &asset_url,
                  const std::string &published_at = "") {
  return std::string(R"({"tag_name": ")") + tag + R"(", )" +
         (published_at.empty() ? std::string()
                               : R"("published_at": ")" + published_at + R"(", )") +
         R"("draft": )" +
         (draft ? "true" : "false") + R"(, "prerelease": )" +
         (prerelease ? "true" : "false") +
         R"(, "html_url": "https://github.com/Gluxur/guition-jc8012p4a1c-intercom/releases/tag/)" +
         tag + R"(", "body": "notes )" + tag +
         R"(", "assets": [{"name": "esp32_p4_webrtc_cam.bin", "browser_download_url": ")" +
         asset_url + R"("}]})";
}

} // namespace

TEST(GithubReleaseList, NewestEntryWinsEvenIfPrerelease) {
  const std::string json = "[" + Entry("v2.4.0-beta.1", true, false, Url("v2.4.0-beta.1")) +
                           "," + Entry("v2.3.0", false, false, Url("v2.3.0")) + "]";
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_newest(json.c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.tag, "v2.4.0-beta.1");
  EXPECT_STREQ(r.asset_url, Url("v2.4.0-beta.1").c_str());
  EXPECT_STREQ(r.notes, "notes v2.4.0-beta.1");
}

TEST(GithubReleaseList, StableNewerThanBetaIsOffered) {
  const std::string json = "[" + Entry("v2.4.0", false, false, Url("v2.4.0")) + "," +
                           Entry("v2.4.0-beta.2", true, false, Url("v2.4.0-beta.2")) + "]";
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_newest(json.c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.tag, "v2.4.0");
}

TEST(GithubReleaseList, SkipsDraftAndEntryWithoutValidAsset) {
  const std::string json =
      "[" + Entry("v2.5.0", false, true, Url("v2.5.0")) + "," +
      Entry("v2.4.0-beta.3", true, false,
            "https://github.com/evil/x/releases/download/v2.4.0-beta.3/esp32_p4_webrtc_cam.bin") +
      "," + Entry("v2.4.0-beta.2", true, false, Url("v2.4.0-beta.2")) + "]";
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_newest(json.c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.tag, "v2.4.0-beta.2");
}

TEST(GithubReleaseList, LatestPublishedWinsWhateverTheListOrder) {
  // Ordre réel de GET /releases le 2026-11-29 : beta.9 en tête, beta.10
  // (publiée après) rangée plus bas. La tablette en beta.9 ne voyait pas la
  // beta.10.
  const std::string json =
      "[" + Entry("v3.0.0-beta.9", true, false, Url("v3.0.0-beta.9"), "2026-11-29T14:28:08Z") +
      "," + Entry("v3.0.0-beta.6", true, false, Url("v3.0.0-beta.6"), "2026-11-29T09:34:03Z") +
      "," + Entry("v3.0.0-beta.10", true, false, Url("v3.0.0-beta.10"), "2026-11-29T15:45:02Z") +
      "," + Entry("v3.0.0-beta.5", true, false, Url("v3.0.0-beta.5"), "2026-11-28T21:00:00Z") + "]";
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_newest(json.c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.tag, "v3.0.0-beta.10");
  EXPECT_STREQ(r.asset_url, Url("v3.0.0-beta.10").c_str());
}

TEST(GithubReleaseList, InvalidNewestFallsBackToNextPublished) {
  const std::string json =
      "[" + Entry("v3.0.0-beta.9", true, false, Url("v3.0.0-beta.9"), "2026-11-29T14:28:08Z") +
      "," + Entry("v3.0.0-beta.10", true, false,
                  "https://github.com/evil/x/releases/download/v3.0.0-beta.10/esp32_p4_webrtc_cam.bin",
                  "2026-11-29T15:45:02Z") + "]";
  github_release::Release r = {};
  ASSERT_TRUE(github_release::parse_newest(json.c_str(), kRepo, kAsset, &r));
  EXPECT_STREQ(r.tag, "v3.0.0-beta.9");
}

TEST(GithubReleaseList, RejectsEmptyOrNonArray) {
  github_release::Release r = {};
  EXPECT_FALSE(github_release::parse_newest("[]", kRepo, kAsset, &r));
  EXPECT_FALSE(github_release::parse_newest(
      Fixture("v2.1.0", "n", Url("v2.1.0")).c_str(), kRepo, kAsset, &r));
  EXPECT_FALSE(github_release::parse_newest("not json", kRepo, kAsset, &r));
  EXPECT_FALSE(github_release::parse_newest(nullptr, kRepo, kAsset, &r));
}
