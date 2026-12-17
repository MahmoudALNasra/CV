#!/usr/bin/env python3
"""Build the portfolio page into site/dist.

Copies site/public and writes the projects and skills from ../portfolio.json into
index.html, so the page has its content before any script runs.
"""
import html
import json
import shutil
from pathlib import Path

SITE = Path(__file__).resolve().parent
DATA = json.loads((SITE.parent / "portfolio.json").read_text(encoding="utf-8"))
DIST = SITE / "dist"


def esc(value):
    return html.escape(str(value), quote=True)


def tags(items):
    return '<ul class="tags">' + "".join(f'<li class="tag">{esc(t)}</li>' for t in items) + "</ul>"


def project(p, number):
    out = ['<article class="project">']
    if p.get("kind"):
        out.append(f'<p class="kind">{esc(p["kind"])}</p>')
    out.append(f'<h3>{esc(p["title"])}</h3>')
    if p.get("summary"):
        out.append(f'<p class="summary">{esc(p["summary"])}</p>')
    url = p.get("url", "")
    if isinstance(url, str) and url.startswith("https://"):
        label = esc(p.get("linkText") or "View project")
        out.append(f'<p class="more"><a href="{esc(url)}" id="project-link-{number}" rel="noopener">{label} →</a></p>')
    if p.get("tags"):
        out.append(tags(p["tags"]))
    out.append("</article>")
    return "".join(out)


def skill_group(g):
    return f'<div class="skill-group"><h3>{esc(g["group"])}</h3>{tags(g["items"])}</div>'


def main():
    page = (SITE / "public" / "index.html").read_text(encoding="utf-8")
    embedded = json.dumps(DATA, ensure_ascii=False, separators=(",", ":"))
    embedded = embedded.replace("</", "<\\/").replace("<!--", "<\\!--")
    parts = {
        "<!--PROJECTS-->": "".join(project(p, i) for i, p in enumerate(DATA["projects"], 1)),
        "<!--SKILLS-->": "".join(skill_group(g) for g in DATA["skills"]),
        "__PORTFOLIO_JSON__": embedded,
    }
    for marker, value in parts.items():
        if page.count(marker) != 1:
            raise SystemExit(f"expected exactly one {marker} in index.html")
        page = page.replace(marker, value)

    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(SITE / "public", DIST)
    (DIST / "index.html").write_text(page, encoding="utf-8")
    print(f"built {DIST}")


if __name__ == "__main__":
    main()
