package dev.roguehome

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.*
import android.graphics.drawable.Drawable
import android.text.TextPaint
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup

/** Car boxes report unreliable screen densities, so sizes are fractions of a 1280x720 design instead of dp. */
fun Context.unit(w: Int = resources.displayMetrics.widthPixels, h: Int = resources.displayMetrics.heightPixels) =
    minOf(w / 1280f, h / 720f)

class Palette(val bg: Int, val sign: Int, val onSign: Int, val panel: Int, val ink: Int, val soft: Int, val accent: Int, val onAccent: Int) {
    companion object {
        private fun c(s: String) = Color.parseColor(s)
        val day = Palette(c("#D5D6D1"), c("#006548"), c("#FFFFFF"), c("#F3F3EF"), c("#171A18"), c("#515753"), c("#FFB81C"), c("#171A18"))
        val night = Palette(c("#070908"), c("#003D2C"), c("#D3DED8"), c("#141816"), c("#CDD3CF"), c("#8C9690"), c("#A87708"), c("#0B0D0C"))
    }
}

object Type {
    lateinit var heavy: Typeface; private set
    lateinit var medium: Typeface; private set
    fun load(c: Context) {
        if (!::heavy.isInitialized) { heavy = c.resources.getFont(R.font.overpass_bold); medium = c.resources.getFont(R.font.overpass_semibold) }
    }
}

private const val ELLIPSIS = "\u2026"

/** Shared drawing and press feedback. */
abstract class Tile(context: Context) : View(context) {
    var palette = Palette.day; set(v) { field = v; invalidate() }
    protected var u = 1f
    protected val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    protected val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    protected val text = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG)
    protected val box = RectF()

    init { Type.load(context); isFocusable = true }

    fun scale(unit: Float) { u = unit }
    override fun drawableStateChanged() { super.drawableStateChanged(); alpha = if (isPressed) 0.7f else 1f }

    protected fun Canvas.panel(color: Int, l: Float, t: Float, r: Float, b: Float, radius: Float) {
        fill.color = color; box.set(l, t, r, b); drawRoundRect(box, radius, radius, fill)
        if (isFocused && !isInTouchMode) {
            line.color = palette.accent; line.strokeWidth = 6 * u; box.inset(3 * u, 3 * u); drawRoundRect(box, radius, radius, line)
        }
    }

    /** Shrinks to fit, then cuts with an ellipsis once shrinking would hurt legibility. */
    protected fun Canvas.fit(s: String, x: Float, baseline: Float, width: Float, max: Float, min: Float, face: Typeface, color: Int, center: Boolean = false) {
        text.typeface = face; text.color = color; text.textSize = max
        val w = text.measureText(s)
        if (w > width) text.textSize = maxOf(min, max * width / w)
        val shown = if (text.measureText(s) <= width + 1) s
            else s.take(text.breakText(s, true, width - text.measureText(ELLIPSIS), null)).trimEnd() + ELLIPSIS
        drawText(shown, if (center) x + (width - text.measureText(shown)) / 2 else x, baseline, text)
    }

    protected fun Canvas.icon(d: Drawable, cx: Float, cy: Float, size: Float, tint: Int?) {
        val h = size / 2
        d.setBounds((cx - h).toInt(), (cy - h).toInt(), (cx + h).toInt(), (cy + h).toInt())
        if (tint != null) d.setTint(tint)
        d.draw(this)
    }
}

/** A freeway guide sign. The large one carries its reason on the tab where a real sign puts the exit number. */
class SignView(context: Context, private val large: Boolean) : Tile(context) {
    private var title = ""; private var detail = ""; private var tab = ""
    private val arrow = context.getDrawable(R.drawable.ic_arrow)!!.mutate()

    fun show(title: String, detail: String, tab: String) {
        if (title == this.title && detail == this.detail && tab == this.tab) return
        this.title = title; this.detail = detail; this.tab = tab
        contentDescription = listOf(tab, title, detail).filter { it.isNotBlank() }.joinToString(", ")
        invalidate()
    }

    override fun onDraw(c: Canvas) {
        val w = width.toFloat(); val h = height.toFloat()
        if (!large) {
            sign(c, 0f, 0f, w, h, 14 * u, 3 * u)
            c.fit(title, 26 * u, h / 2 + 15 * u, w - 52 * u, 42 * u, 28 * u, Type.heavy, palette.onSign)
            return
        }
        val tabH = 66 * u
        text.typeface = Type.medium; text.textSize = 32 * u
        val tabW = minOf(w * 0.8f, text.measureText(tab) + 56 * u)
        sign(c, w - tabW, 0f, w, tabH + 5 * u, 14 * u, 3 * u)
        c.fit(tab, w - tabW + 28 * u, 45 * u, tabW - 56 * u, 32 * u, 28 * u, Type.medium, palette.onSign)
        sign(c, 0f, tabH, w, h, 22 * u, 5 * u)
        val inner = w - 88 * u
        val hasDetail = detail.isNotBlank()
        c.fit(title, 44 * u, tabH + 158 * u, inner, 132 * u, 60 * u, Type.heavy, palette.onSign)
        if (hasDetail) c.fit(detail, 46 * u, h - 52 * u, inner - 130 * u, 34 * u, 28 * u, Type.medium, palette.onSign)
        c.icon(arrow, w - 92 * u, h - 84 * u, 104 * u, palette.onSign)
    }

    private fun sign(c: Canvas, l: Float, t: Float, r: Float, b: Float, radius: Float, stroke: Float) {
        c.panel(palette.sign, l, t, r, b, radius)
        line.color = if (isFocused && !isInTouchMode) palette.accent else palette.onSign
        line.strokeWidth = stroke
        val i = stroke * 2
        box.set(l + i, t + i, r - i, b - i)
        c.drawRoundRect(box, radius - i / 2, radius - i / 2, line)
    }
}

class ClockView(context: Context) : Tile(context) {
    private var time = ""; private var date = ""
    init { isFocusable = false }
    fun show(time: String, date: String) {
        if (time != this.time || date != this.date) { this.time = time; this.date = date; contentDescription = "$time, $date"; invalidate() }
    }
    override fun onDraw(c: Canvas) {
        c.fit(time, 4 * u, 72 * u, width * 0.6f, 84 * u, 60 * u, Type.heavy, palette.ink)
        text.typeface = Type.medium; text.textSize = 30 * u; text.color = palette.soft
        c.drawText(date, width - text.measureText(date) - 4 * u, 72 * u, text)
    }
}

class SongView(context: Context) : Tile(context) {
    private var song: NowPlaying? = null; private var allowed = true
    private val shape = Path(); private val art = Paint(Paint.FILTER_BITMAP_FLAG or Paint.ANTI_ALIAS_FLAG)
    private val crop = Rect()

    fun show(song: NowPlaying?, allowed: Boolean) {
        this.song = song; this.allowed = allowed
        contentDescription = song?.let { "${it.title}, ${it.artist}" } ?: if (allowed) "Open music" else "Show what's playing"
        invalidate()
    }

    override fun onDraw(c: Canvas) {
        val w = width.toFloat(); val h = height.toFloat()
        c.panel(palette.panel, 0f, 0f, w, h, 22 * u)
        val s = song
        val pad = 28 * u
        val inner = w - 2 * pad
        if (s == null) {
            c.fit(if (allowed) "Music" else "Show the song here", pad, h / 2, inner, 54 * u, 38 * u, Type.heavy, palette.ink)
            c.fit(if (allowed) "Tap to open your player" else "Tap to allow, once", pad, h / 2 + 48 * u, inner, 30 * u, 26 * u, Type.medium, palette.soft)
            return
        }
        val textTop = h - 124 * u
        val bmp = s.art
        if (bmp != null && !bmp.isRecycled) {
            box.set(0f, 0f, w, textTop)
            shape.rewind()
            shape.addRoundRect(box, floatArrayOf(22 * u, 22 * u, 22 * u, 22 * u, 0f, 0f, 0f, 0f), Path.Direction.CW)
            // Centre-crop the cover to the panel.
            val k = minOf(bmp.width / box.width(), bmp.height / box.height())
            val cw = (box.width() * k).toInt(); val ch = (box.height() * k).toInt()
            crop.set((bmp.width - cw) / 2, (bmp.height - ch) / 2, (bmp.width + cw) / 2, (bmp.height + ch) / 2)
            art.alpha = if (palette === Palette.night) 150 else 255
            c.save(); c.clipPath(shape); c.drawBitmap(bmp, crop, box, art); c.restore()
        }
        c.fit(s.title, pad, textTop + 58 * u, inner, 44 * u, 34 * u, Type.heavy, palette.ink)
        c.fit(s.artist, pad, textTop + 100 * u, inner, 30 * u, 26 * u, Type.medium, palette.soft)
    }
}

class ButtonView(context: Context) : Tile(context) {
    private var icon: Drawable? = null; private var label = ""; private var own = true; private var strong = false
    var locked = false; set(v) { if (field != v) { field = v; invalidate() } }

    /** [own] icons are ours and take the palette's colour. App icons keep their own. */
    fun show(icon: Drawable?, label: String, showLabel: Boolean = true, own: Boolean = true, strong: Boolean = false) {
        this.icon = if (own) icon?.mutate() else icon
        this.label = if (showLabel) label else ""; this.own = own; this.strong = strong
        contentDescription = label
        invalidate()
    }

    override fun onDraw(c: Canvas) {
        val w = width.toFloat(); val h = height.toFloat()
        c.panel(if (strong) palette.accent else palette.panel, 0f, 0f, w, h, 18 * u)
        val ink = when { strong -> palette.onAccent; locked -> palette.soft; else -> palette.ink }
        val d = icon
        if (label.isEmpty()) { d?.let { c.icon(it, w / 2, h / 2, 60 * u, if (own) ink else null) }; return }
        text.typeface = Type.medium; text.textSize = 30 * u
        val size = 52 * u; val gap = 16 * u
        val tw = minOf(text.measureText(label), w - size - gap - 32 * u)
        val x = (w - size - gap - tw) / 2
        d?.let { it.alpha = if (locked) 90 else 255; c.icon(it, x + size / 2, h / 2, size, if (own) ink else null) }
        c.fit(label, x + size + gap, h / 2 + 11 * u, tw + 1, 30 * u, 26 * u, Type.medium, ink)
    }
}

/** The whole home screen. Nothing scrolls and nothing moves, so a hand can learn where things are. */
@SuppressLint("ViewConstructor")
class HomeLayout(context: Context) : ViewGroup(context) {
    val main = SignView(context, true)
    val others = List(3) { SignView(context, false) }
    val clock = ClockView(context)
    val song = SongView(context)
    val prev = ButtonView(context); val play = ButtonView(context); val next = ButtonView(context)
    val speak = ButtonView(context)
    val pins = List(Store.MAX_PINS) { ButtonView(context) }
    val apps = ButtonView(context)
    private val tiles: List<Tile> = listOf(main) + others + clock + song + prev + play + next + speak + pins + apps

    init { tiles.forEach(::addView) }

    fun palette(p: Palette) { setBackgroundColor(p.bg); tiles.forEach { it.palette = p } }

    override fun onMeasure(ws: Int, hs: Int) = setMeasuredDimension(MeasureSpec.getSize(ws), MeasureSpec.getSize(hs))

    override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
        val x0 = paddingLeft.toFloat(); val y0 = paddingTop.toFloat()
        val w = (width - paddingLeft - paddingRight).toFloat(); val h = (height - paddingTop - paddingBottom).toFloat()
        val u = context.unit(w.toInt(), h.toInt())
        tiles.forEach { it.scale(u) }
        val m = 22 * u; val g = 16 * u
        val dockH = 108 * u; val rowH = 116 * u
        val dockY = h - m - dockH; val rowY = dockY - g - rowH
        val leftW = (w - 2 * m - g) * 0.62f; val rx = m + leftW + g; val rw = w - m - rx

        fun View.at(x: Float, y: Float, vw: Float, vh: Float) {
            measure(MeasureSpec.makeMeasureSpec(vw.toInt(), MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(vh.toInt(), MeasureSpec.EXACTLY))
            layout((x0 + x).toInt(), (y0 + y).toInt(), (x0 + x).toInt() + vw.toInt(), (y0 + y).toInt() + vh.toInt())
        }
        fun row(views: List<View>, x: Float, y: Float, total: Float, vh: Float) {
            if (views.isEmpty()) return
            val each = (total - g * (views.size - 1)) / views.size
            views.forEachIndexed { i, v -> v.at(x + i * (each + g), y, each, vh) }
        }
        val shown = others.filter { it.visibility == VISIBLE }
        main.at(m, m, leftW, (if (shown.isEmpty()) dockY else rowY) - g - m)
        row(shown, m, rowY, leftW, rowH)
        clock.at(rx, m, rw, 92 * u)
        song.at(rx, m + 100 * u, rw, rowY - g - m - 100 * u)
        row(listOf(prev, play, next), rx, rowY, rw, rowH)
        row(listOf(speak) + pins.filter { it.visibility == VISIBLE } + apps, m, dockY, w - 2 * m, dockH)
    }

    override fun onInterceptTouchEvent(ev: MotionEvent) = false
}
