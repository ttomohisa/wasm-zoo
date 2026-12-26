"""Stage notices from the pinned upstream tree before any generated files exist."""
from pathlib import Path
import re
import shutil
import sys

source, output = map(Path, sys.argv[1:])
output.mkdir(parents=True, exist_ok=True)

# Some components place the terms in READMEs or refer to separate texts.
# Fail on a missing file so upstream updates cannot silently drop a notice.
paths = {
    "LICENSE", "doc/COPYING", "DroidSansFallback.NOTICE", "jpeg/README",
    "freetype/LICENSE.TXT", "freetype/docs/FTL.TXT", "freetype/docs/GPLv2.TXT",
    "freetype/src/bdf/README", "freetype/src/pcf/README",
}
for file in source.rglob("*"):
    rel = file.relative_to(source)
    name = file.name.upper()
    if len(rel.parts) > 5 or file.is_symlink() or not file.is_file():
        continue
    if name.startswith(("LICENSE", "COPYING", "COPYRIGHT", "NOTICE")) or name.endswith("-LICENSE.TXT"):
        paths.add(rel.as_posix())
for rel in sorted(paths):
    destination = output / rel.replace("/", "_").replace(" ", "_")
    if destination.exists() or not (source / rel).stat().st_size:
        raise ValueError("Duplicate destination or empty notice for " + rel)
    shutil.copyfile(source / rel, destination)
(output / "INDEX.txt").write_text("\n".join(sorted(paths)) + "\n", encoding="utf-8")

# The Adobe CMaps carry their notices inside PostScript comments. Retain
# each distinct block and list the source files that use it. Ghostscript's
# LICENSE explicitly covers Identity-UTF16-H separately.
groups = {}
for cmap in sorted((source / "Resource/CMap").iterdir()):
    if cmap.name == "Identity-UTF16-H" or not cmap.is_file():
        continue
    header = cmap.read_bytes().split(b"%%EndComments", 1)[0]
    block = b"\n".join(line for line in header.splitlines() if line.startswith(b"%%Copyright:"))
    if b"Redistribution" not in block or b"DISCLAIMER" not in block.upper():
        raise ValueError("Review the notice in " + cmap.name)
    groups.setdefault(block, []).append(cmap.name)
if not groups:
    raise ValueError("Missing Adobe CMap notices")
with (output / "Resource_CMap-NOTICES.txt").open("wb") as notices:
    for block, names in groups.items():
        notices.write(("Resource/CMap files\n" + ", ".join(names) + "\n\n").encode())
        notices.write(block + b"\n\n")

header = (source / "freetype/include/freetype/freetype.h").read_text(encoding="utf-8")
years = re.search(r"Copyright \(C\) (\d{4}-\d{4}) by", header)
if not years:
    raise ValueError("Review the FreeType copyright dates")
(output / "ACKNOWLEDGMENTS.txt").write_text(
    "This software is based in part on the work of the Independent JPEG Group.\n"
    f"Portions of this software are copyright © {years[1]} The FreeType Project "
    "(https://freetype.org). All rights reserved.\n"
    "For Adobe CMap notices, see Resource_CMap-NOTICES.txt.\n"
    "INDEX.txt lists the original paths of individual notice files in the source archive. "
    "File names in this directory replace spaces and path separators with underscores.\n",
    encoding="utf-8",
)
