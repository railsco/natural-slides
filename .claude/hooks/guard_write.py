#!/usr/bin/env python3
"""PreToolUse hook for Write/Edit/MultiEdit.

Blocks (exit 2) writes that contain hard-coded secrets or patterns forbidden by
the security rules. The reason is printed to stderr so the model can fix it.
Only the *new* text is inspected (Write.content / Edit.new_string / MultiEdit edits).
"""
import json
import re
import sys

SECRET_PATTERNS = [
    (r"AKIA[0-9A-Z]{16}", "AWSアクセスキー"),
    (r"sk-ant-[A-Za-z0-9_\-]{20,}", "Anthropic APIキー"),
    (r"sk-(?:proj-)?[A-Za-z0-9_\-]{32,}", "OpenAI系APIキー"),
    (r"gh[pousr]_[A-Za-z0-9]{36,}", "GitHubトークン"),
    (r"github_pat_[A-Za-z0-9_]{40,}", "GitHub fine-grained トークン"),
    (r"xox[abprs]-[A-Za-z0-9\-]{10,}", "Slackトークン"),
    (r"AIza[0-9A-Za-z_\-]{35}", "Google APIキー"),
    (r"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----", "秘密鍵"),
    (r"(?i)\b(?:password|passwd|secret|api_?key|token)\s*[:=]\s*[\"'][^\"'\s$]{12,}[\"']",
     "ハードコードされた認証情報らしき値"),
]

# Code-only checks (skipped for docs such as *.md)
CODE_PATTERNS = [
    (r"dangerouslySetInnerHTML", "dangerouslySetInnerHTML", True),
    (r"\bv-html\s*=", "v-html", True),
    (r"\.(?:inner|outer)HTML\s*\+?=", "innerHTML/outerHTML への代入", True),
    (r"\$(?:query|execute)RawUnsafe\b", "Prisma の Unsafe raw API", False),
    (r"(?i)\b(?:raw|unsafe)SQL\s*\(", "Unsafe 系 raw SQL", False),
    (r"(?is)[\"'`]\s*(?:SELECT|INSERT|UPDATE|DELETE)\b[^\"'`;]*[\"'`]\s*\+\s*\w",
     "SQLの文字列連結", False),
    (r"(?is)\bf[\"'](?:SELECT|INSERT|UPDATE|DELETE)\b[^\"']*\{", "SQLのf-string埋め込み", False),
    (r"(?is)`\s*(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*\$\{", "SQLのテンプレート文字列埋め込み", False),
    (r"(?i)Access-Control-Allow-Origin[\"']?\s*[,:]\s*[\"']\*[\"']", "CORS の * 許可", False),
    (r"(?i)\borigin\s*:\s*(?:[\"']\*[\"']|true\b)", "CORS の * / Originオウム返し", False),
]

DOC_EXT = (".md", ".mdx", ".txt", ".rst")
ALLOW_SECRET_FILES = (".env.example", ".env.sample", ".env.template")


def new_texts(tool_name, tool_input):
    if tool_name == "Write":
        yield tool_input.get("content", "") or ""
    elif tool_name == "Edit":
        yield tool_input.get("new_string", "") or ""
    elif tool_name == "MultiEdit":
        for e in tool_input.get("edits", []) or []:
            yield e.get("new_string", "") or ""


def main():
    try:
        data = json.load(sys.stdin)
    except Exception:
        return 0  # malformed input: do not block unrelated work
    tool_name = data.get("tool_name", "")
    tool_input = data.get("tool_input", {}) or {}
    path = tool_input.get("file_path", "") or ""
    text = "\n".join(new_texts(tool_name, tool_input))
    if not text:
        return 0

    problems = []
    lines = text.splitlines()

    def line_of(match_start):
        return text.count("\n", 0, match_start) + 1

    if not path.endswith(ALLOW_SECRET_FILES):
        for pat, label in SECRET_PATTERNS:
            for m in re.finditer(pat, text):
                problems.append(f"- {label}（追加内容の{line_of(m.start())}行目）: 環境変数から読む形にしてください")
                break

    if not path.lower().endswith(DOC_EXT):
        has_purify = "DOMPurify" in text or "sanitize(" in text
        for pat, label, purify_ok in CODE_PATTERNS:
            if purify_ok and has_purify:
                continue
            m = re.search(pat, text)
            if m:
                hint = "DOMPurify で無害化してから使ってください" if purify_ok else \
                       "プレースホルダ/ORM・許可リスト方式で書き直してください"
                problems.append(f"- {label}（追加内容の{line_of(m.start())}行目）: {hint}")

    if problems:
        print(f"Blocked by security hook: {path}\n" + "\n".join(problems), file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
