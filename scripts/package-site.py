"""Copy tracked application files into the GitHub Pages artifact."""
from pathlib import Path
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent.parent
DESTINATION = ROOT / "_site"
EXTENSIONS = {".html", ".css", ".js", ".json", ".svg", ".png", ".jpg", ".webp", ".woff2", ".mp3", ".wav", ".bin", ".txt"}
CSS_IMPORT_RE = re.compile(r"""^\s*@import\s+(?:url\(\s*(['"]?)([^'")]+)\1\s*\)|(['"])([^'"]+)\3)\s*;\s*$""", re.MULTILINE)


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
    if not (DESTINATION / "index.html").is_file():
        raise ValueError("Missing index.html")
    (DESTINATION / ".nojekyll").touch()
    print(f"Packaged {count} application files in {DESTINATION.name}/")


if __name__ == "__main__":
    main()
