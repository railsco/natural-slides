#!/usr/bin/env python3
"""SessionStart hook（再開・コンテキスト圧縮の直後）。

SessionStart フックの標準出力はモデルのコンテキストに追加される。
圧縮で会話の要約から進行状況が抜け落ちても、STATE.md の内容をそのまま読み込ませ直す。
"""
import os
from pathlib import Path

MAX_CHARS = 6000
root = Path(os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd()))
f = root / "STATE.md"
if f.exists():
    text = f.read_text(encoding="utf-8", errors="replace")
    if len(text) > MAX_CHARS:
        text = text[:MAX_CHARS] + "\n…（以下省略。全文は STATE.md）"
    print("## 現在の進行状況（STATE.md）\n"
          "会話の要約より、このファイルの内容を優先すること。作業の区切りごとに更新すること。\n\n" + text)
