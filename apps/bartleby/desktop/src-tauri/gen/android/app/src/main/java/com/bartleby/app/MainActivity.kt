package com.bartleby.app

import android.graphics.Color
import android.os.Bundle
import android.view.View
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

class MainActivity : TauriActivity() {
  // Replaced below: Wry would leave the app while a dialog is open.
  override val handleBackNavigation = false

  override fun onCreate(savedInstanceState: Bundle?) {
    // The app is always dark, so the clock and system buttons are always light.
    val dark = SystemBarStyle.dark(Color.TRANSPARENT)
    enableEdgeToEdge(dark, dark)
    super.onCreate(savedInstanceState)
    keepClearOfSystemBars()
  }

  /**
   * Insets the whole app from the system bars, cutouts, and keyboard. CSS safe
   * areas miss the system bars on older web views; consuming the insets keeps
   * newer ones from adding the same space twice.
   */
  private fun keepClearOfSystemBars() {
    val content = findViewById<View>(android.R.id.content)
    content.setBackgroundResource(R.color.app_background)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val covered = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or
          WindowInsetsCompat.Type.displayCutout() or
          WindowInsetsCompat.Type.ime()
      )
      view.setPadding(covered.left, covered.top, covered.right, covered.bottom)
      WindowInsetsCompat.CONSUMED
    }
  }

  override fun onWebViewCreate(webView: WebView) {
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        // apps/bartleby/desktop/src/main.ts closes the open dialog, if there is one.
        webView.evaluateJavascript("globalThis.bartlebyHandleBack?.() === true") { handled ->
          if (handled != "true") {
            moveTaskToBack(true)
          }
        }
      }
    })
  }
}
