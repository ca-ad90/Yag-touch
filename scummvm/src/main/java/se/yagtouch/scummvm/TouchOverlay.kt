package se.yagtouch.scummvm

import android.annotation.SuppressLint
import android.app.Activity
import android.graphics.Color
import android.view.KeyCharacterMap
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import org.json.JSONObject
import org.scummvm.scummvm.R
import org.scummvm.scummvm.ScummVM
import org.scummvm.scummvm.ScummVMEvents

// Ingen riktig adress. Den behövs bara för att sparade layouter ska få en egen plats.
private const val BASE_URL = "https://scummvm.yagtouch.invalid/"
private const val PAGE = "<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>" +
    "<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}</style><body>"

/**
 * Samma kontroller som på yag.im, i en genomskinlig WebView ovanpå ScummVM.
 * Syns bara medan ett spel körs. I ScummVM:s startfönster gäller dess vanliga pekstyrning.
 */
@SuppressLint("SetJavaScriptEnabled")
class TouchOverlay(
    private val activity: Activity,
    private val scummvm: ScummVM,
    private val events: ScummVMEvents,
    layout: FrameLayout,
) {
    private val web = OverlayView(activity)
    private val scummvmButtons: View = activity.findViewById(R.id.button_layout)
    private val heldKeys = HashSet<Int>()
    private var loaded = false
    private var game: String? = null

    init {
        web.setBackgroundColor(Color.TRANSPARENT)
        web.visibility = View.GONE
        setFocusable(false)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.addJavascriptInterface(Bridge(), "ScummBridge")
        val script = activity.assets.open("scummvm-touch.js").bufferedReader().use { it.readText() }
        web.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                if (loaded || activity.isDestroyed) return
                loaded = true
                view.evaluateJavascript(script, null)
                showGame()
            }
        }
        layout.addView(web, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        web.loadDataWithBaseURL(BASE_URL, PAGE, "text/html", "utf-8", null)
    }

    /** Anropas från ScummVM:s tråd när ett spel startar (namnet i listan) eller avslutas (null). */
    fun setGame(target: String?) = activity.runOnUiThread {
        game = target
        showGame()
    }

    private fun showGame() {
        if (!loaded) return
        web.visibility = if (game == null) View.GONE else View.VISIBLE
        scummvmButtons.visibility = if (game == null) View.VISIBLE else View.GONE
        setFocusable(false)
        web.evaluateJavascript("yagTouchGame(${game?.let(JSONObject::quote)})", null)
    }

    /** ScummVM tar inte emot något medan appen är pausad, så släpp tangenterna innan. */
    fun releaseKeys() {
        val keys = synchronized(heldKeys) { heldKeys.toList().also { heldKeys.clear() } }
        for (key in keys) pushKey(KeyEvent.ACTION_UP, key, 0)
    }

    fun destroy() {
        loaded = false
        (web.parent as? FrameLayout)?.removeView(web)
        web.destroy()
    }

    // Utan fokus går ett anslutet tangentbord och bakåtknappen till ScummVM.
    private fun setFocusable(on: Boolean) {
        web.isFocusable = on
        web.isFocusableInTouchMode = on
        if (!on) activity.findViewById<View>(R.id.main_surface).requestFocus()
    }

    private fun pushKey(action: Int, keyCode: Int, meta: Int) {
        val char = KeyCharacterMap.load(KeyCharacterMap.VIRTUAL_KEYBOARD).get(keyCode, meta) and KeyCharacterMap.COMBINING_ACCENT_MASK
        scummvm.pushEvent(ScummVMEvents.JE_KEY, action, keyCode, char, meta, 0, 0)
    }

    /** Anropas från controls/src/scummvm.ts, på WebView:ns egen tråd. */
    private inner class Bridge {
        @JavascriptInterface
        fun push(type: Int, a: Int, b: Int, c: Int, d: Int, e: Int, f: Int) = scummvm.pushEvent(type, a, b, c, d, e, f)

        @JavascriptInterface
        fun key(down: Boolean, keyCode: Int, meta: Int) {
            synchronized(heldKeys) { if (down) heldKeys.add(keyCode) else heldKeys.remove(keyCode) }
            pushKey(if (down) KeyEvent.ACTION_DOWN else KeyEvent.ACTION_UP, keyCode, meta)
        }

        @JavascriptInterface
        fun touchMode(mode: Int) = events.setTouchMode(mode)

        @JavascriptInterface
        fun editing(on: Boolean) = activity.runOnUiThread { setFocusable(on) }
    }

    /** Släpper igenom en riktig mus till ScummVM, som hanterar den själv. */
    private class OverlayView(activity: Activity) : WebView(activity) {
        override fun dispatchTouchEvent(event: MotionEvent): Boolean {
            if (event.getToolType(0) == MotionEvent.TOOL_TYPE_MOUSE) return false
            // Leverera pekningar direkt i stället för att samla dem till nästa bildruta.
            if (event.actionMasked == MotionEvent.ACTION_DOWN) requestUnbufferedDispatch(event)
            return super.dispatchTouchEvent(event)
        }

        override fun dispatchGenericMotionEvent(event: MotionEvent) = false
    }
}
