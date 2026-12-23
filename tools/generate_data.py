# -*- coding: utf-8 -*-
"""生成小程序词库 JS 与本地语音合成清单。"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))

from data_chars import CHARS  # noqa: E402
from data_words_idioms import WORDS, IDIOMS  # noqa: E402

TONE_MAP = {
    "ā": "a", "á": "a", "ǎ": "a", "à": "a",
    "ē": "e", "é": "e", "ě": "e", "è": "e",
    "ī": "i", "í": "i", "ǐ": "i", "ì": "i",
    "ō": "o", "ó": "o", "ǒ": "o", "ò": "o",
    "ū": "u", "ú": "u", "ǔ": "u", "ù": "u",
    "ǖ": "u", "ǘ": "u", "ǚ": "u", "ǜ": "u", "ü": "u",
}


def strip_tones(text):
    return "".join(TONE_MAP.get(ch, ch) for ch in text.lower())


def build_keys(readings):
    keys = set()
    for r in readings:
        compact = strip_tones(r["pinyin"]).replace(" ", "").replace("·", "")
        syllables = [strip_tones(s) for s in r["pinyin"].replace("·", " ").split() if s.strip()]
        short_initials = "".join(s[0] for s in syllables if s)
        long_initials = "".join(("zh" if s.startswith("zh") else "ch" if s.startswith("ch") else "sh" if s.startswith("sh") else s[0]) for s in syllables if s)
        keys.add(compact)
        keys.add(short_initials)
        keys.add(long_initials)
        keys.update(s for s in syllables if s)
    return sorted(k for k in keys if k)


def main():
    raw_all = CHARS + WORDS + IDIOMS
    seen_words = {}
    for item in raw_all:
        w = item["word"]
        assert w not in seen_words, f"Duplicate word: {w}"
        seen_words[w] = True

    word_to_id = {}
    items = []
    manifest = []

    for idx, item in enumerate(raw_all, start=1):
        wid = f"w{idx:03d}"
        word_to_id[item["word"]] = wid

        readings_out = []
        for r_idx, r in enumerate(item["readings"]):
            assert r["pinyin"], item["word"]
            assert r["senses"], item["word"]
            audio_file = f"{wid}_{r_idx}.mp3"
            is_poly = len(item["readings"]) > 1
            cue = r.get("cue", "") if is_poly else ""
            audio_text = cue or item["word"]
            readings_out.append({
                "pinyin": r["pinyin"],
                "gloss": r["gloss"],
                "note": r.get("note", ""),
                "cue": cue,
                "audio": audio_file,
                "senses": [
                    {
                        "pos": s["pos"],
                        "text": s["text"],
                        "examples": s["examples"],
                    }
                    for s in r["senses"]
                ],
            })
            manifest.append({"file": audio_file, "text": audio_text, "word": item["word"]})

        first_reading = readings_out[0]
        plain_main = strip_tones(first_reading["pinyin"]).replace(" ", "")
        search_text_parts = [item["word"], first_reading["gloss"], " ".join(item.get("tags", []))]
        for ro in readings_out:
            search_text_parts.append(ro["gloss"])
            for s in ro["senses"]:
                search_text_parts.append(s["text"])
                search_text_parts.extend(s["examples"])
        if item.get("allusion"):
            a = item["allusion"]
            search_text_parts.extend([a["source"], a["dynasty"], a["title"]])

        related = []
        for rw in item.get("related", []):
            if rw not in related:
                related.append(rw)

        entry = {
            "id": wid,
            "word": item["word"],
            "category": item["category"],
            "pinyin": first_reading["pinyin"],
            "pinyinPlain": plain_main,
            "initial": plain_main[0] if plain_main else "",
            "gloss": first_reading["gloss"],
            "traditional": item.get("traditional", ""),
            "radical": item.get("radical", ""),
            "strokes": item.get("strokes", 0),
            "structure": item.get("structure", ""),
            "tags": sorted(set(item.get("tags", []) + (["典故"] if item.get("allusion") else []) + (["多音字"] if len(readings_out) > 1 else []))),
            "readings": readings_out,
            "searchKeys": build_keys(item["readings"]),
            "searchText": " ".join(dict.fromkeys(search_text_parts)),
            "related": related,
        }
        if item.get("allusion"):
            entry["allusion"] = item["allusion"]
        items.append(entry)

    # 二次补全 relatedItems：优先手动关联，再按共同标签补足同库词条
    by_word = {it["word"]: it for it in items}
    for it in items:
        rel = []
        rel_ids = set()
        for rw in it["related"]:
            if rw in by_word and by_word[rw]["id"] not in rel_ids and rw != it["word"]:
                rel.append({"id": by_word[rw]["id"], "word": rw})
                rel_ids.add(by_word[rw]["id"])
        for cand in items:
            if len(rel) >= 4:
                break
            if cand["id"] == it["id"] or cand["id"] in rel_ids:
                continue
            if set(cand["tags"]) & set(it["tags"]):
                rel.append({"id": cand["id"], "word": cand["word"]})
                rel_ids.add(cand["id"])
        it["related"] = rel

    out = "// 本文件由 tools/generate_data.py 自动生成，请勿手工编辑\n" + \
          "module.exports = " + json.dumps(items, ensure_ascii=False, separators=(",", ":")) + ";\n"
    data_path = ROOT / "miniprogram" / "data" / "dictionary.js"
    data_path.write_text(out, encoding="utf-8")

    manifest_path = ROOT / "tools" / "audio_manifest.json"
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    stats = {
        "total": len(items),
        "hanzi": sum(1 for it in items if it["category"] == "汉字"),
        "words": sum(1 for it in items if it["category"] == "词语"),
        "idioms": sum(1 for it in items if it["category"] == "成语"),
        "polyphonic": sum(1 for it in items if len(it["readings"]) > 1),
        "allusions": sum(1 for it in items if "allusion" in it),
        "audioFiles": len(manifest),
        "dictBytes": len(out.encode("utf-8")),
    }
    print(json.dumps(stats, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
