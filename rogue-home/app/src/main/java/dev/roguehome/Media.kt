package dev.roguehome

import android.content.ComponentName
import android.content.Context
import android.graphics.Bitmap
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.view.KeyEvent

/** Android only shows the current song to apps with notification access. This service exists to hold it and reads nothing. */
class MediaAccess : NotificationListenerService()

data class NowPlaying(val title: String, val artist: String, val art: Bitmap?, val playing: Boolean, val app: String)

class MediaHub(private val context: Context, private val onChange: (NowPlaying?) -> Unit) {
    private val manager = context.getSystemService(MediaSessionManager::class.java)
    private val audio = context.getSystemService(AudioManager::class.java)
    private val component = ComponentName(context, MediaAccess::class.java)
    private var watched = emptyList<MediaController>()
    private var current: MediaController? = null
    private var listening = false

    private val sessions = MediaSessionManager.OnActiveSessionsChangedListener { watch(it.orEmpty()) }
    private val callback = object : MediaController.Callback() {
        override fun onPlaybackStateChanged(state: PlaybackState?) = publish()
        override fun onMetadataChanged(metadata: MediaMetadata?) = publish()
    }

    val allowed: Boolean
        get() = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
            .orEmpty().split(':').any { ComponentName.unflattenFromString(it) == component }

    fun start() {
        if (listening || !allowed) { if (!listening) onChange(null); return }
        try {
            manager.addOnActiveSessionsChangedListener(sessions, component)
            listening = true
            watch(manager.getActiveSessions(component))
        } catch (e: SecurityException) { onChange(null) }
    }

    fun stop() {
        if (listening) manager.removeOnActiveSessionsChangedListener(sessions)
        listening = false
        watched.forEach { it.unregisterCallback(callback) }
        watched = emptyList()
        current = null
    }

    private fun watch(list: List<MediaController>) {
        watched.forEach { it.unregisterCallback(callback) }
        watched = list
        watched.forEach { it.registerCallback(callback) }
        publish()
    }

    private fun publish() {
        val c = watched.firstOrNull { it.isPlaying } ?: watched.firstOrNull { it.metadata != null }
        current = c
        val m = c?.metadata
        if (c == null || m == null) { onChange(null); return }
        onChange(NowPlaying(
            title = m.text(MediaMetadata.METADATA_KEY_TITLE) ?: m.text(MediaMetadata.METADATA_KEY_DISPLAY_TITLE) ?: "Unknown title",
            artist = m.text(MediaMetadata.METADATA_KEY_ARTIST) ?: m.text(MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE) ?: "",
            art = m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART) ?: m.getBitmap(MediaMetadata.METADATA_KEY_ART),
            playing = c.isPlaying,
            app = c.packageName,
        ))
    }

    private val MediaController.isPlaying get() = playbackState?.state.let { it == PlaybackState.STATE_PLAYING || it == PlaybackState.STATE_BUFFERING }
    private fun MediaMetadata.text(key: String) = getText(key)?.toString()?.takeIf { it.isNotBlank() }

    // The key-event fallback means the buttons still work before notification access is granted.
    fun playPause() = current?.let { if (it.isPlaying) it.transportControls.pause() else it.transportControls.play() } ?: key(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
    fun next() = current?.transportControls?.skipToNext() ?: key(KeyEvent.KEYCODE_MEDIA_NEXT)
    fun previous() = current?.transportControls?.skipToPrevious() ?: key(KeyEvent.KEYCODE_MEDIA_PREVIOUS)

    private fun key(code: Int) {
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, code))
        audio.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, code))
    }
}
