const { withMainActivity } = require('@expo/config-plugins')

function addImport(contents, importLine) {
  if (contents.includes(importLine)) return contents
  return contents.replace(/(package\s+[^\r\n]+\r?\n)/, `$1${importLine}\n`)
}

/**
 * Converts Android ACTION_SEND (text/plain) share intents into
 * sonde://scan?text=<encoded> ACTION_VIEW intents so expo-linking receives them.
 */
module.exports = function withShareIntent(config) {
  return withMainActivity(config, (cfg) => {
    let src = cfg.modResults.contents

    if (cfg.modResults.language === 'kt') {
      src = addImport(src, 'import android.content.Intent')
      src = addImport(src, 'import android.net.Uri')

      if (!src.includes('private fun handleShareIntent(')) {
        src = src.replace(
          /override fun onCreate\(/,
          `private fun handleShareIntent(intent: Intent?) {
    if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
      val sharedText = intent.getStringExtra(Intent.EXTRA_TEXT)
      if (!sharedText.isNullOrBlank()) {
        intent.action = Intent.ACTION_VIEW
        intent.data = Uri.parse("sonde://scan?text=" + Uri.encode(sharedText))
      }
    }
  }

  override fun onCreate(`,
        )
      }

      if (!src.includes('handleShareIntent(intent)')) {
        src = src.replace(
          /super\.onCreate\(/,
          'handleShareIntent(intent)\n    super.onCreate(',
        )
      }

      if (src.includes('override fun onNewIntent(')) {
        if (!src.includes('handleShareIntent(intent)\n    super.onNewIntent(')) {
          src = src.replace(
            /super\.onNewIntent\(/,
            'handleShareIntent(intent)\n    setIntent(intent)\n    super.onNewIntent(',
          )
        }
      } else {
        src = src.replace(
          /override fun onCreate\(/,
          `override fun onNewIntent(intent: Intent) {
    handleShareIntent(intent)
    setIntent(intent)
    super.onNewIntent(intent)
  }

  override fun onCreate(`,
        )
      }
    }

    cfg.modResults.contents = src
    return cfg
  })
}
