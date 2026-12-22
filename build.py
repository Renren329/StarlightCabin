"""Rebuild the offline winter cabin using only the packaged sources (Python 3.9+)."""
import base64
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
VENDOR = SRC / "vendor"


def read(name):
    return (SRC / name).read_text(encoding="utf-8")


def encode(data):
    return base64.b64encode(data).decode("ascii")


def dump(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def script(text):
    return re.sub(r"</script", r"<\\/script", text, flags=re.I)


def build():
    # Include only the built-in materials, never files dropped in a working directory.
    assets = {}
    for name in read("assets.txt").splitlines():
        path = SRC / "assets" / name
        kind = {".jpg": "jpeg", ".webp": "webp"}[path.suffix]
        assets[path.stem] = f"data:image/{kind};base64," + encode(path.read_bytes())
    hands = {key: encode((VENDOR / (key + ".gz")).read_bytes())
             for key in ("module", "wasm", "loader", "model", "workerModule")}
    shell = read("index.template.html")
    samples = json.loads(read("samples.json"))
    assert len(samples) == 6
    photos = [dict(sample=i, **card) for i, card in enumerate(samples)]
    letter = json.loads(read("letter.json"))
    album = dict(version=2, photos=photos, letter=letter, tracks={})
    constants = {
        "GIFT_TEMPLATE": dump(encode(shell.encode("utf-8"))),
        "ASSETS": dump(assets),
        "HAND_FILES": dump(hands),
        "BOUQUET_LIGHT": dump(encode((SRC / "bouquet-light.bin").read_bytes())),
        "BAKED_CONTACTS": read("surface-contact.json"),
        "FURNITURE_LIGHT_OFFSETS": read("surface-radiance.json"),
        "samplePhotos": dump(samples),
    }
    preamble = "\n".join(f"const {key}={value};" for key, value in constants.items())
    scripts = read("scripts.txt").splitlines()
    body = "\n".join(read(name) for name in scripts)
    app = "\n".join([
        read("music.js"), read("offline-fallback.js"),
        "try{(()=>{'use strict';", read("vendor/geometry.js"), preamble,
        "window.winterFallbackSample=i=>ASSETS['photo-'+i];", body,
        "/*qa-slot*/", "})();}catch(error){console.error(error);window.openWinterFallback();}",
    ])
    cards = "".join(
        '<figure class="postcard-print"><img src="' + assets["photo-" + str(i)]
        + '" alt=""><strong>' + escape(card["name"]) + "</strong></figure>"
        for i, card in enumerate(photos)
    )
    parts = {
        "__ALBUM__": dump(album),
        "/*STYLE*/": "\n".join(read(n) for n in read("styles.txt").splitlines()),
        "/*THREE*/": script(read("vendor/three.min.js")),
        "/*APP*/": script(app),
        "<!--LICENSES-->": '<template id="third-party-notices"><pre>'
            + escape((ROOT / "NOTICE.txt").read_text(encoding="utf-8")) + "</pre></template>",
        "<!--POSTCARD-PHOTOS-->": cards,
        "<!--POSTCARD-LETTER-->": "<h2>" + escape(letter["to"]) + "</h2><p>"
            + escape(letter["body"]) + '</p><p class="sign">' + escape(letter["from"]) + "</p>",
    }
    for key in parts:
        assert shell.count(key) == 1, key
    html = re.sub("|".join(map(re.escape, parts)), lambda m: parts[m.group()], shell)
    out = ROOT / "index.html"
    stage = out.with_suffix(".html.part")
    stage.write_bytes(html.encode("utf-8"))
    stage.replace(out)
    print(f"Built {out.name} ({out.stat().st_size / 1048576:.2f} MiB)")


if __name__ == "__main__":
    build()
