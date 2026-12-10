#!/usr/bin/env python3
"""PreToolUse hook for Bash.

Permission deny rules cover Read/Edit of .env, but `cat .env` via Bash is not.
This hook blocks shell access to secret files and a few check-bypassing flags.
"""
import json
import re
import sys

RULES = [
    (r"(?<![\w.-])\.env(?:\.(?!example\b|sample\b|template\b)[\w.-]+)?(?![\w.-])",
     ".env ファイルへのシェル経由アクセス（中身を読まずに、必要な変数名だけをユーザーに確認してください）"),
    (r"(?:^|[\s/])(?:id_rsa|id_ed25519)(?!\.pub)\b|\.pem\b", "秘密鍵ファイルへのアクセス"),
    (r"\bgit\s+(?:commit|push)\b[^\n]*--no-verify\b", "--no-verify によるチェック回避（原因を直してください）"),
    (r"\bgit\s+add\b[^\n]*(?:\s|/)\.env\b", ".env のステージング"),
    (r"\bgit\s+push\b[^\n]*\s(?:-f|--force)\b", "force push"),
    (r"\brm\s+-[a-zA-Z]*r[a-zA-Z]*f|\brm\s+-[a-zA-Z]*f[a-zA-Z]*r", "rm -rf"),
    (r"\b(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:ba|z)?sh\b", "ダウンロードしたスクリプトの直接実行"),
]


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0
    cmd = (data.get("tool_input", {}) or {}).get("command", "") or ""
    hits = [label for pat, label in RULES if re.search(pat, cmd)]
    if hits:
        print("Blocked by security hook:\n" + "\n".join(f"- {h}" for h in hits), file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
