"""Turns still pictures into short films that join up with themselves.

python3 stills.py <pictures folder> <output folder> [name]
Needs numpy, opencv-python and ffmpeg. Nothing is downloaded.
"""
import subprocess, sys
import cv2, numpy as np

FPS = 24
src, out = sys.argv[1], sys.argv[2]
only = sys.argv[3] if len(sys.argv) > 3 else None


def load(name, w, h):
    im = cv2.imread(f"{src}/{name}")
    k = max(w / im.shape[1], h / im.shape[0])
    im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    y, x = (im.shape[0] - h) // 2, (im.shape[1] - w) // 2
    return im[y:y + h, x:x + w].astype(np.float32) / 255


def save(name, frames, w, h, crf):
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-",
                          "-an", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", f"{out}/{name}.mp4"], stdin=subprocess.PIPE)
    for f in frames:
        p.stdin.write((np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
    p.stdin.close()
    assert p.wait() == 0


def soft(mask, r):
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), r)


def rain(name, picture, w, h, n=120, drops=260, crf=27):
    """Falling rain that shows up where there is light behind it, and a lamp that breathes."""
    im = load(picture, w, h)
    lum = im.max(axis=2)
    lit = np.clip(soft(lum, w / 40) * 2.2 + 0.12, 0, 1)[..., None]
    warm = (soft(np.clip((im[..., 2] - im[..., 0]) * 2, 0, 1) * (lum > 0.55), w / 60))[..., None]
    rng = np.random.default_rng(7)
    layers = []
    for falls, length, thick, power, count in ((2, 0.035, 1, 0.34, drops), (3, 0.06, 1, 0.42, drops // 2), (4, 0.11, 2, 0.26, drops // 7)):
        layers.append((falls, length, thick, power, rng.random((count, 2)), rng.uniform(0.5, 1, count)))

    def frames():
        for t in range(n):
            p = t / n
            sheet = np.zeros((h, w), np.float32)
            for falls, length, thick, power, at, bright in layers:
                one = np.zeros((h, w), np.float32)
                for (x, y), b in zip(at, bright):
                    yy = ((y + p * falls) % 1) * (1 + 2 * length) - length
                    xx = x - yy * 0.05
                    a = (int(xx * w * 16), int(yy * h * 16)); z = (int((xx - length * 0.05) * w * 16), int((yy + length) * h * 16))
                    cv2.line(one, a, z, float(b * power), thick, cv2.LINE_AA, 4)
                sheet += cv2.GaussianBlur(one, (0, 0), 0.6 * thick)
            breathe = 0.10 * np.sin(2 * np.pi * p) + 0.05 * np.sin(2 * np.pi * 3 * p + 1)
            yield im * (1 + warm * breathe * 1.6) + sheet[..., None] * lit * np.array([0.86, 0.93, 1.0], np.float32)
    save(name, frames(), w, h, crf)


def coast(name="coast", w=1280, h=854, n=168, crf=25):
    """The sea and the clouds move; the land and the car stay where they are."""
    im = load("coast.png", w, h)
    s = np.array([w, h])
    sea = np.zeros((h, w), np.float32); sky = np.zeros((h, w), np.float32)
    cv2.fillPoly(sea, [(np.array([[.68, .222], [.60, .30], [.52, .325], [.535, .36], [.51, .40], [.52, .47], [.555, .51], [.51, .53], [.55, .59], [.575, .66], [.62, .70], [.66, .74], [1.0, .93], [1.0, .222]]) * s).astype(np.int32)], 1)
    cv2.fillPoly(sky, [(np.array([[0, 0], [1, 0], [1, .195], [.67, .195], [.60, .175], [.42, .155], [.34, .125], [.2, .07], [0, .045]]) * s).astype(np.int32)], 1)
    lum = soft(im.mean(axis=2), 2)
    rocks = np.clip((lum - 0.10) / 0.10, 0, 1)
    sea = soft(sea, 5) * soft(cv2.erode(rocks, np.ones((5, 5))), 3); sky = soft(sky, 8)
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    near = np.clip((Y / h - 0.21) / 0.6, 0, 1)
    swell = soft(np.random.default_rng(3).standard_normal((h, w)), 26); swell /= np.abs(swell).max()
    fx = sea * (-(10 + 46 * near) + swell * 26 * near) + sky * 34
    fy = sea * (4 + 20 * near + swell * 14 * near) + sky * 3

    def at(p):
        return cv2.remap(im, X - fx * (p - 0.5), Y - fy * (p - 0.5), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)

    def frames():
        for t in range(n):
            a = t / n; b = (a + 0.5) % 1
            k = 1 - abs(2 * a - 1)
            yield at(a) * k + at(b) * (1 - k)
    save(name, frames(), w, h, crf)


def cabin(name="cabin", w=1280, h=720, n=168, crf=27):
    """Street lights passing over the seats."""
    im = load("interior.webp", w, h)
    Y, X = np.mgrid[0:h, 0:w].astype(np.float32)
    d = X / w + (Y / h) * 0.35
    grain = np.clip(soft(im.mean(axis=2), 1.5) * 3, 0, 1)[..., None]

    def frames():
        for t in range(n):
            p = t / n
            light = np.zeros((h, w), np.float32)
            for off, width, power in ((0, 0.13, 1.0), (0.46, 0.09, 0.6)):
                c = ((p + off) % 1) * 2.6 - 0.6
                light += power * np.exp(-((d - c) / width) ** 2)
            tint = np.array([0.62, 0.86, 1.08], np.float32)
            yield im * (0.86 + light[..., None] * tint * 1.05 * grain)
    save(name, frames(), w, h, crf)


jobs = {
    "coast": coast,
    "cabin": cabin,
    "welcome": lambda: rain("welcome", "chauffeur.webp", 820, 764),
    "umbrella": lambda: rain("umbrella", "umbrella.png", 720, 1080, drops=300),
}
for name, job in jobs.items():
    if only in (None, name):
        job(); print(name)
