# -*- coding: utf-8 -*-
"""批量合成内置朗读音频（MP3，存放于 subAudio 分包）。"""
import asyncio
import json
import sys
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "miniprogram" / "subAudio" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

VOICE = "zh-CN-XiaoxiaoNeural"
RATE = "+8%"


async def synthesize_one(sem, item):
    target = OUT_DIR / item["file"]
    if target.exists() and target.stat().st_size > 1800:
        return True, item["file"], "cached"
    async with sem:
        for attempt in range(4):
            try:
                communicate = edge_tts.Communicate(item["text"], voice=VOICE, rate=RATE)
                await communicate.save(str(target))
                if target.exists() and target.stat().st_size > 1800:
                    return True, item["file"], f"{target.stat().st_size}B"
            except Exception as exc:  # noqa: BLE001
                print(f"retry {attempt + 1} {item['file']}: {exc}", flush=True)
                await asyncio.sleep(1.5 * (attempt + 1))
        return False, item["file"], "failed"


async def main():
    manifest = json.loads((ROOT / "tools" / "audio_manifest.json").read_text(encoding="utf-8"))
    sem = asyncio.Semaphore(8)
    tasks = [synthesize_one(sem, item) for item in manifest]
    ok = 0
    failed = []
    for coro in asyncio.as_completed(tasks):
        success, fname, info = await coro
        if success:
            ok += 1
        else:
            failed.append(fname)
        if (ok + len(failed)) % 20 == 0:
            print(f"progress: ok={ok}, failed={len(failed)}", flush=True)
    total_bytes = sum(f.stat().st_size for f in OUT_DIR.glob("*.mp3"))
    print(json.dumps({"ok": ok, "failed": failed, "totalMB": round(total_bytes / 1024 / 1024, 2)}, ensure_ascii=False), flush=True)
    if failed:
        sys.exit(2)


if __name__ == "__main__":
    asyncio.run(main())
