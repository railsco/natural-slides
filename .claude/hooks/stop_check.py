#!/usr/bin/env python3
"""Stop hook: エージェントが作業を終えようとするたびに、完了してよいかを検査する。

検査内容（どれか1つでも失敗したら exit 2 で終了をブロックし、理由をモデルに返す）:
  1. テスト        … STOP_HOOK_TEST_CMD、未設定ならプロジェクト構成から自動判定。テストが無ければ省略
  2. テスト削除    … 未コミットの変更でテストファイルが消えていないか
  3. 秘密情報      … gitleaks が入っていれば未コミットの差分を検査
  4. 依存の脆弱性  … package.json / lockfile が変わっていれば npm audit --audit-level=high

直せない失敗で無限に続かないよう、連続ブロックは MAX_STOP_RETRIES 回（既定3）まで。
超えたら終了を許可し、未解決の内容をユーザーに表示する。
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

MAX_RETRIES = int(os.environ.get("MAX_STOP_RETRIES", "3") or 3)
ROOT = Path(os.environ.get("CLAUDE_PROJECT_DIR", os.getcwd()))
TEST_FILE = re.compile(
    r"(^|/)(tests?|__tests__|spec)/|[._-](test|spec)\.[A-Za-z]+$|(^|/)test_[^/]*\.py$")
DEP_FILES = {"package.json", "package-lock.json", "npm-shrinkwrap.json"}


def run(args, timeout=540):
    try:
        p = subprocess.run(args, cwd=ROOT, capture_output=True, text=True, timeout=timeout)
        return p.returncode, p.stdout + p.stderr
    except subprocess.TimeoutExpired:
        return 124, f"タイムアウトしました: {' '.join(args)}"
    except FileNotFoundError:
        return 127, f"見つかりません: {args[0]}"


def tail(text, n=80):
    return "\n".join(text.strip().splitlines()[-n:])


def detect_test_cmd():
    cmd = os.environ.get("STOP_HOOK_TEST_CMD", "").strip()
    if cmd:
        return cmd
    pkg = ROOT / "package.json"
    if pkg.exists():
        text = pkg.read_text(errors="replace")
        if re.search(r'"test"\s*:', text) and "no test specified" not in text:
            return "npm test --silent"
    if (ROOT / "pyproject.toml").exists() or (ROOT / "pytest.ini").exists() or (ROOT / "tests").is_dir():
        return "pytest -q" if shutil.which("pytest") else ""
    if (ROOT / "go.mod").exists():
        return "go test ./..."
    if (ROOT / "Cargo.toml").exists():
        return "cargo test --quiet"
    mk = ROOT / "Makefile"
    if mk.exists() and re.search(r"^test:", mk.read_text(errors="replace"), re.M):
        return "make test"
    return ""


def changed_files():
    code, out = run(["git", "status", "--porcelain", "--untracked-files=all"], 30)
    if code != 0:
        return []
    return [(line[:2], line[3:].split(" -> ")[-1]) for line in out.splitlines() if len(line) > 3]


def counter_path(session_id):
    safe = re.sub(r"[^A-Za-z0-9_-]", "", session_id) or "unknown"
    return Path(tempfile.gettempdir()) / f"claude-stop-check-{safe}"


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        data = {}
    counter = counter_path(str(data.get("session_id", "unknown")))

    failures = []

    # 1. tests
    test_cmd = detect_test_cmd()
    if test_cmd:
        code, out = run(["bash", "-c", test_cmd])
        if code != 0:
            failures.append(f"テストが失敗しています。\n実行コマンド: {test_cmd}\n"
                            f"----- 出力（末尾80行） -----\n{tail(out)}")

    files = changed_files()

    # 2. deleted tests
    deleted = [p for st, p in files if "D" in st and TEST_FILE.search(p)]
    if deleted:
        failures.append("テストファイルが削除されています（テストを消して通すのは禁止）:\n  "
                        + "\n  ".join(deleted)
                        + "\n意図した削除なら、理由を STATE.md の「ブロック中」に書いて人間の承認を待ってください。")

    # 3. secrets (gitleaks; if not installed, CI の security.yml が検査する)
    if files and shutil.which("gitleaks"):
        for extra in ([], ["--staged"]):
            code, out = run(["gitleaks", "git", "--pre-commit", *extra, "--no-banner", "--redact", "-v"], 120)
            if code == 1:
                failures.append("gitleaks が秘密情報を検出しました。コードから消して環境変数から読む形にしてください:\n"
                                + tail(out, 40))
                break

    # 4. npm audit when dependencies changed
    if any(Path(p).name in DEP_FILES for _, p in files) and (ROOT / "package-lock.json").exists() \
            and shutil.which("npm"):
        code, out = run(["npm", "audit", "--audit-level=high"], 180)
        if code not in (0, 124, 127):
            failures.append("npm audit で high 以上の脆弱性があります:\n" + tail(out, 40))

    if not failures:
        counter.unlink(missing_ok=True)
        return 0

    try:
        count = int(counter.read_text().strip()) + 1
    except Exception:
        count = 1

    body = "\n\n".join(failures)
    if count > MAX_RETRIES:
        counter.unlink(missing_ok=True)
        print(json.dumps({"systemMessage":
              f"⚠️ 完了前チェックが {MAX_RETRIES} 回連続で失敗したため、終了を許可しました。"
              f"STATE.md の「ブロック中」に書いて人間に引き継いでください。\n\n{body}"},
              ensure_ascii=False))
        return 0

    counter.write_text(str(count))
    print(f"完了前チェックが失敗しています（{count}/{MAX_RETRIES}）。直してから完了してください。\n\n{body}",
          file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
