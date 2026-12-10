#!/usr/bin/env python3
"""두 텍스트 모델에게 한 줄 게임잼 작품을 하나씩 요청하고 공유 링크를 출력합니다."""

import argparse
import base64
import http.client
import json
import os
import re
import secrets
import sys
import tempfile
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urlsplit, urlunsplit
from urllib.request import Request, urlopen

LOCAL_ENDPOINT = "http://localhost:11434/v1"
RESPONSE_LIMIT = 128 * 1024
ROLES = {
    "stealth": "잠입·눈치 게임: 누르고 있으면 준비가 진행되고, 고양이 귀가 쫑긋하면 손을 뗀다. subject는 준비할 물건이다.",
    "rhythm": "리듬 게임: 다가오는 표식이 목표 지점에 맞닿을 때 탭한다. subject는 박자를 맞출 물건이다.",
}
TEXT_LIMITS = {"title": 30, "subject": 24, "flavor": 80}


class JamError(ValueError):
    """A message suitable for printing without response text or credentials."""


def single_line(value, limit):
    if not isinstance(value, str):
        raise ValueError
    value = value.strip()
    if not value or len(value.encode("utf-16-le")) // 2 > limit:
        raise ValueError
    if len(value.splitlines()) != 1 or any(ord(c) < 32 or 127 <= ord(c) <= 159 for c in value):
        raise ValueError
    return value


def public_author(value, label, keys):
    """Return a display name without publishing credentials or a local model path."""
    fallback = f"모델 {label}"
    if not value.isprintable() or any(key and key in value for key in keys):
        return fallback
    try:
        name = single_line(value, 100)
    except ValueError:
        return fallback
    if any(c in name for c in "/\\@?=&%#<>"):
        return fallback
    if re.search(r"(?:\b(?:https?|file|data|mailto):|\blocalhost\b|\bwww\.|\bBearer\s|"
                 r"\b(?:sk-|hf_|gh[pousr]_|github_pat_|AKIA))", name, re.I):
        return fallback
    if re.search(r"\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b|\b(?:\d{1,3}\.){3}\d{1,3}\b", name, re.I):
        return fallback
    return name


def checked_url(value, *, endpoint):
    try:
        parts = urlsplit(value)
        if not parts.hostname or parts.scheme not in {"http", "https"} or parts.username is not None:
            raise ValueError
        if parts.password is not None or parts.fragment or any(c.isspace() or c == "\\" for c in value):
            raise ValueError
        _ = parts.port  # Also reject an invalid port before making any requests.
        if not endpoint and parts.query:
            raise ValueError
    except ValueError:
        if endpoint:
            raise JamError("모델 주소에는 사용자 정보와 # 조각이 없는 HTTP(S) 주소를 입력하세요.") from None
        raise JamError("게임 사이트 주소에는 사용자 정보, 쿼리, # 조각이 없는 HTTP(S) 주소를 입력하세요.") from None
    if not endpoint:
        return urlunsplit(parts)
    path = parts.path.rstrip("/") or "/v1"
    if not path.endswith("/chat/completions"):
        path += "/chat/completions"
    return urlunsplit((parts.scheme, parts.netloc, path, parts.query, ""))


def parse_entry(raw):
    # Some local instruction models put their JSON answer in a Markdown fence.
    if isinstance(raw, str) and raw.strip().startswith("```"):
        lines = raw.strip().splitlines()
        if lines[0].lower() in {"```json", "```"} and lines[-1] == "```":
            raw = "\n".join(lines[1:-1])
    entry = json.loads(raw)
    if not isinstance(entry, dict) or set(entry) != set(TEXT_LIMITS) | {"accent"}:
        raise ValueError
    accent = entry["accent"]
    if not isinstance(accent, str) or not re.fullmatch("#[0-9A-Fa-f]{6}", accent):
        raise ValueError
    return {
        "title": single_line(entry["title"], TEXT_LIMITS["title"]),
        "subject": single_line(entry["subject"], TEXT_LIMITS["subject"]),
        "accent": accent.upper(),
        "flavor": single_line(entry["flavor"], TEXT_LIMITS["flavor"]),
    }


def ask(label, role, prompt, model, endpoint, key):
    rules = (
        "당신은 누룽지 게임잼 참가자다. 주제는 사용자가 보낸 한 줄이다. "
        f"당신의 고정 게임 규칙은 다음과 같다. {ROLES[role]} "
        "기존 규칙에 어울리는 게임 한 편의 문구를 한국어로 짧게 지어라. "
        "JSON 객체 하나만 반환하라. 필드는 title(게임 제목, 최대 30자), "
        "subject(소재 이름, 최대 24자), accent(색상 #RRGGBB), "
        "flavor(분위기를 전하는 문장, 최대 80자)다. 각 값은 한 줄 문자열이다. "
        "코드, HTML, 다른 규칙이나 추가 필드는 넣지 마라."
    )
    payload = json.dumps({"model": model, "messages": [
        {"role": "system", "content": rules}, {"role": "user", "content": prompt},
    ], "stream": False}, ensure_ascii=False).encode("utf-8")
    try:
        req = Request(endpoint, data=payload, headers={"Content-Type": "application/json"})
        if key:
            req.add_unredirected_header("Authorization", "Bearer " + key)
        with urlopen(req, timeout=120) as response:
            data = response.read(RESPONSE_LIMIT + 1)
    except HTTPError as exc:
        status = exc.code
        exc.close()
        raise JamError(f"모델 {label} 요청 실패 (HTTP {status}). 모델 이름과 서버 설정을 확인하세요.") from None
    except (OSError, URLError, http.client.HTTPException, ValueError):
        raise JamError(f"모델 {label}에 연결할 수 없습니다. 서버 주소와 실행 상태를 확인하세요.") from None
    if len(data) > RESPONSE_LIMIT:
        raise JamError(f"모델 {label} 응답이 너무 큽니다.")
    try:
        raw = json.loads(data)["choices"][0]["message"]["content"]
        if not isinstance(raw, str):
            raise ValueError
        return parse_entry(raw)
    except (ValueError, TypeError, KeyError, IndexError, RecursionError):
        raise JamError(f"모델 {label}의 응답이 작품 규격과 다릅니다. 네 필드와 글자 수, 색상을 확인하세요.") from None


def write_pack(path, content):
    tmp = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=path.parent, delete=False) as dest:
            tmp = Path(dest.name)
            dest.write(content + "\n")
        tmp.replace(path)
        tmp = None
    except OSError:
        raise JamError("작품 JSON을 저장할 수 없습니다. 출력 폴더와 쓰기 권한을 확인하세요.") from None
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, epilog=(
        "기본 서버는 로컬 Ollama입니다. API 키는 모델별 환경 변수 JAM_API_KEY_A, JAM_API_KEY_B로 전달하세요."
    ))
    parser.add_argument("prompt", help="게임잼 주제 한 줄 (최대 120자)")
    for side in ("a", "b"):
        upper = side.upper()
        parser.add_argument(f"--model-{side}", required=True, help=f"모델 {upper}의 서버 모델 이름")
        parser.add_argument(f"--author-{side}", help=f"공유 링크에 표시할 모델 {upper}의 공개 별칭 (최대 100자)")
        parser.add_argument(f"--endpoint-{side}", default=os.environ.get(f"JAM_ENDPOINT_{upper}", LOCAL_ENDPOINT),
                            help=f"OpenAI 호환 API 주소 (/v1 또는 /chat/completions). 환경 변수 JAM_ENDPOINT_{upper}")
    parser.add_argument("--base-url", default=os.environ.get("JAM_BASE_URL"), help="공유할 게임 사이트 URL (또는 JAM_BASE_URL)")
    parser.add_argument("--seed", type=int, help="게임 재현용 정수 (0~4294967295, 기본값 무작위)")
    parser.add_argument("--out", type=Path, metavar="FILE", help="공유 링크와 같은 내용의 작품 JSON을 파일로 저장")
    args = parser.parse_args(argv)
    try:
        try:
            prompt = single_line(args.prompt, 120)
        except ValueError:
            raise JamError("주제를 120자 이내의 한 줄로 입력하세요.") from None
        if not args.base_url:
            raise JamError("공유할 게임 사이트를 --base-url 또는 JAM_BASE_URL로 지정하세요.")
        site = checked_url(args.base_url, endpoint=False)
        endpoints = [checked_url(value, endpoint=True) for value in (args.endpoint_a, args.endpoint_b)]
        models = [args.model_a.strip(), args.model_b.strip()]
        if not all(models) or (endpoints[0], models[0]) == (endpoints[1], models[1]):
            raise JamError("서로 다른 두 모델 설정을 지정하세요.")
        seed = secrets.randbits(32) if args.seed is None else args.seed
        if not 0 <= seed < 2**32:
            raise JamError("시드는 0부터 4294967295 사이의 정수여야 합니다.")
        keys = [os.environ.get(f"JAM_API_KEY_{label}", "") for label in ("A", "B")]
        if any(key and (key in prompt or key in unquote(site)) for key in keys):
            raise JamError("주제나 사이트 주소에 설정된 인증 키가 들어 있습니다.")
        authors = {
            "stealth": public_author(args.model_a if args.author_a is None else args.author_a, "A", keys),
            "rhythm": public_author(args.model_b if args.author_b is None else args.author_b, "B", keys),
        }
        pack = {"v": 1, "prompt": prompt, "seed": seed, "authors": authors}
        for label, role, model, url, key in zip(("A", "B"), ROLES, models, endpoints, keys):
            entry = ask(label, role, prompt, model, url, key)
            if any(secret and any(secret in text for text in entry.values()) for secret in keys):
                raise JamError("모델 응답에 설정된 인증 키가 들어 있습니다.")
            pack[role] = entry
        content = json.dumps(pack, ensure_ascii=False, separators=(",", ":"))
        encoded = base64.urlsafe_b64encode(content.encode("utf-8")).decode("ascii").rstrip("=")
        if args.out is not None:
            write_pack(args.out, content)
        print(site + "#jam=" + encoded)
    except JamError as exc:
        parser.exit(1, f"오류: {exc}\n")


if __name__ == "__main__":
    main()
