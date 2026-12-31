"""Build the GitHub Pages artifact, or serve the sources with --serve."""
from functools import partial
from html import escape
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
DESTINATION = ROOT / "_site"
EXTENSIONS = {".html", ".css", ".js", ".json", ".svg", ".png", ".jpg", ".webp", ".woff2", ".mp3", ".wav", ".bin", ".txt"}
MEDIAPIPE_SOURCE = ROOT / "node_modules/@mediapipe/tasks-vision"
MEDIAPIPE_DEST_PREFIX = Path("shared/vendor/mediapipe")
MEDIAPIPE_EXTENSIONS = {".mjs", ".js", ".wasm"}
MEDIAPIPE_FILES = (
    "vision_bundle.mjs",
    "wasm/vision_wasm_internal.js",
    "wasm/vision_wasm_internal.wasm",
    "wasm/vision_wasm_nosimd_internal.js",
    "wasm/vision_wasm_nosimd_internal.wasm",
)
MEDIAPIPE_LICENSE = MEDIAPIPE_DEST_PREFIX / "LICENSE.txt"
CSS_IMPORT_RE = re.compile(r"""^\s*@import\s+(?:url\(\s*(['"]?)([^'")]+)\1\s*\)|(['"])([^'"]+)\3)\s*;\s*$""", re.MULTILINE)
CARDS_MARKER = "{{module-cards}}"


def mediapipe_files() -> dict[str, Path]:
    missing: list[str] = []
    resolved: dict[str, Path] = {}
    for rel in MEDIAPIPE_FILES:
        source = MEDIAPIPE_SOURCE / rel
        if source.suffix not in MEDIAPIPE_EXTENSIONS:
            raise ValueError(f"Disallowed MediaPipe file extension: {rel}")
        if not source.is_file():
            missing.append(str(source.relative_to(ROOT)))
            continue
        if source.is_symlink():
            raise ValueError(f"Symbolic links are not supported: {source.relative_to(ROOT)}")
        resolved[(MEDIAPIPE_DEST_PREFIX / rel).as_posix()] = source
    if missing:
        raise FileNotFoundError(
            "Missing MediaPipe runtime files (run `npm ci --ignore-scripts`): " + ", ".join(missing)
        )
    return resolved


def load_catalog() -> list[dict]:
    return json.loads((ROOT / "shared/catalog.json").read_text(encoding="utf-8"))


def render_card(module: dict) -> str:
    text = {key: escape(str(value)) for key, value in module.items()}
    return (
        f'        <article class="module"><svg class="module-icon" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="{text["icon"]}"/></svg><div>'
        f'<span class="tag">{text["tag"]}</span><h3><a href="poc/{text["path"]}/">{text["title"]}</a></h3>'
        f'<p>{text["description"]}</p></div></article>'
    )


def render_index() -> str:
    source = (ROOT / "index.html").read_text(encoding="utf-8")
    if source.count(CARDS_MARKER) != 1:
        raise ValueError(f"index.html must contain {CARDS_MARKER} exactly once")
    if not re.search(rf'<div id="module-list"[^>]*>\s*{re.escape(CARDS_MARKER)}\s*</div>', source):
        raise ValueError(f"#module-list must contain only {CARDS_MARKER}")
    cards = "\n".join(render_card(module) for module in load_catalog())
    return source.replace(CARDS_MARKER, cards)


def render_catalog_script() -> str:
    return f"window.STUDY_MODULES = {json.dumps(load_catalog(), ensure_ascii=False)};\n"


GENERATED = {"index.html": render_index, "shared/catalog.js": render_catalog_script}


class SourceHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".mjs": "text/javascript",
        ".wasm": "application/wasm",
    }

    def send_head(self):
        name = urlsplit(self.path).path.lstrip("/") or "index.html"
        if name in GENERATED:
            body = GENERATED[name]().encode()
            self.send_response(200)
            self.send_header("Content-Type", self.guess_type(name))
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            return BytesIO(body)
        vendor_prefix = f"{MEDIAPIPE_DEST_PREFIX.as_posix()}/"
        if name.startswith(vendor_prefix):
            rel = name.removeprefix(vendor_prefix)
            if rel in MEDIAPIPE_FILES:
                source = MEDIAPIPE_SOURCE / rel
                if not source.is_file() or source.is_symlink():
                    self.send_error(404, f"Missing MediaPipe asset: {rel} (run npm ci)")
                    return None
                handle = source.open("rb")
                self.send_response(200)
                self.send_header("Content-Type", self.guess_type(name))
                self.send_header("Content-Length", str(source.stat().st_size))
                self.end_headers()
                return handle
        return super().send_head()


def serve():
    with ThreadingHTTPServer(("127.0.0.1", 4173), partial(SourceHandler, directory=ROOT)) as server:
        print("Serving http://127.0.0.1:4173/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


def bundle_css(path: Path, tracked_set: set[Path], stack: tuple[Path, ...] = (), inlined: set[Path] | None = None) -> str:
    resolved = path.resolve()
    if resolved in stack:
        cycle = " -> ".join(str(p.relative_to(ROOT)) for p in (*stack, resolved))
        raise ValueError(f"Cyclic CSS @import: {cycle}")

    def replace(match: re.Match[str]) -> str:
        raw_ref = (match.group(2) or match.group(4) or "").strip()
        if not raw_ref or "://" in raw_ref or raw_ref.startswith(("//", "/", "data:")):
            return match.group(0)
        child = (resolved.parent / raw_ref).resolve()
        if not child.is_relative_to(ROOT) or child not in tracked_set:
            raise ValueError(f"Invalid CSS @import '{raw_ref}' in {resolved.relative_to(ROOT)}")
        if child.is_symlink():
            raise ValueError(f"Symbolic links are not supported: {child.relative_to(ROOT)}")
        if inlined is not None:
            inlined.add(child)
        return bundle_css(child, tracked_set, (*stack, resolved), inlined)

    content = resolved.read_text(encoding="utf-8")
    bundled = CSS_IMPORT_RE.sub(replace, content)
    return bundled if bundled.endswith("\n") else f"{bundled}\n"


def main():
    tracked = [
        name
        for name in subprocess.check_output(
            ["git", "ls-files", "-z", "--", "index.html", "favicon.svg", "shared/", "poc/"], cwd=ROOT
        ).decode().split("\0")
        if name
    ]
    tracked_paths = [ROOT / name for name in tracked if (ROOT / name).suffix in EXTENSIONS]
    for source in tracked_paths:
        if source.is_symlink():
            raise ValueError(f"Symbolic links are not supported: {source.relative_to(ROOT)}")
    tracked_resolved = {source.resolve() for source in tracked_paths}

    inlined_css: set[Path] = set()
    bundled_css: dict[Path, str] = {}
    for source in tracked_paths:
        if source.suffix == ".css":
            bundled_css[source.resolve()] = bundle_css(source, tracked_resolved, inlined=inlined_css)

    vendor_files = mediapipe_files()
    if not (ROOT / MEDIAPIPE_LICENSE).is_file():
        raise FileNotFoundError(f"Missing MediaPipe license file: {MEDIAPIPE_LICENSE.as_posix()}")

    if DESTINATION.exists():
        shutil.rmtree(DESTINATION)
    DESTINATION.mkdir()
    count = 0
    for source in tracked_paths:
        resolved = source.resolve()
        if resolved in inlined_css:
            continue
        target = DESTINATION / source.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        if source.suffix == ".css":
            target.write_text(bundled_css[resolved], encoding="utf-8")
        else:
            shutil.copyfile(source, target)
        count += 1
    for rel_dest, source in vendor_files.items():
        target = DESTINATION / rel_dest
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        count += 1
    license_target = DESTINATION / MEDIAPIPE_LICENSE
    if not license_target.is_file():
        license_target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / MEDIAPIPE_LICENSE, license_target)
        count += 1
    for name, render in GENERATED.items():
        (DESTINATION / name).write_text(render(), encoding="utf-8")
    (DESTINATION / ".nojekyll").touch()
    print(f"Packaged {count} application files in {DESTINATION.name}/")


if __name__ == "__main__":
    serve() if "--serve" in sys.argv[1:] else main()
