#!/usr/bin/env python3
"""Extract, generate, translate, and validate Fallowborn locale catalogs.

This is development tooling only. It statically reads source text; it never
executes game code. The shipped browser game has no Python dependency.
"""

from __future__ import annotations

import argparse
import dataclasses
import html
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any, Iterable


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
JS = ROOT / "js"
I18N = ROOT / "i18n"
HASH_SCHEMA = 1
CATALOG_SCHEMA = 1
EVENT_FILES = sorted(DATA.glob("events_*.js"))
REGION_FILES = [(DATA / f"bookmark_476_{region}.js", region)
                for region in ("italy", "dalmatia_east", "gaul_iberia", "africa", "outer")]
CANDIDATE_FILES = [(DATA / "bookmark_711.js", "711")]
BOOKMARK_FILE = DATA / "bookmarks.js"
# Generic review candidates. Files with bespoke owners in CANDIDATE_FILES
# keep their own key layout and are not extracted a second time here.
CANDIDATE_BOOKMARK_FILES = [
    (path, path.stem.split("_")[-1])
    for path in sorted(DATA.glob("bookmark_*.js"))
    if re.fullmatch(r"bookmark_[0-9]+", path.stem)
    and path not in {candidate for candidate, _ in CANDIDATE_FILES}
]
EXPANSION_BOOKMARK_FILES = [
    (path, path.stem.split("_")[1])
    for path in sorted(DATA.glob("bookmark_*_expansion.js"))
    if re.fullmatch(r"bookmark_[0-9]+_expansion", path.stem)
]
STARTS_FILE = DATA / "starts.js"
TECHNOLOGY_FILE = DATA / "technology.js"
ACTIONS_FILE = DATA / "actions.js"
SOURCE_FILES = [
    ROOT / "index.html",
    *[
        path
        for path in sorted(JS.glob("*.js"))
        if path.name not in {"i18n.js", "messages.js", "portrait.js", "mapview.js"}
    ],
]
STRUCTURED_DATA = {
    "traits": "trait",
    "ailments": "ailment",
    "modifiers": "modifier",
    "cultureTraditions": "cultureTradition",
    "cultures": "culture",
    "religions": "religion",
    "buildings": "building",
    "fortLevels": "fort",
    "holdings": "holding",
    "careers": "career",
    "positions": "position",
    "localCouncilMotions": "localCouncilMotion",
    "feudalServiceCharters": "feudalServiceCharter",
    "schooling": "schooling",
    "enterprises": "enterprise",
    "householdStandards": "householdStandard",
    "marketGoods": "marketGood",
    "marketEndowmentTypes": "marketEndowment",
    "travelPurposes": "travelPurpose",
    "councilSeats": "councilSeat",
    "settlementKinds": "settlementKind",
    "authorityOffices": "authorityOffice",
    "administrationProfiles": "administrationProfile",
    "legitimacySources": "legitimacySource",
    "politicalBlocs": "politicalBloc",
    "policies": "policy",
    "privileges": "privilege",
    "items": "item",
    "plots": "plot",
    "justiceSentences": "justiceSentence",
    "legalTraditions": "legalTradition",
    "techDomains": "techDomain",
    "techTraditions": "techTradition",
    "tech": "tech",
    "unitClasses": "unitClass",
    "tenureArchetypes": "tenureArchetype",
    "tenureDuties": "tenureDuty",
    "tenureRights": "tenureRight",
    "seasonKinds": "seasonKind",
    "climateZones": "climateZone",
    "weatherKinds": "weatherKind",
    "dayWeatherKinds": "dayWeatherKind",
    "siteResourceProfiles": "siteResourceProfile",
    "productionGoods": "productionGood",
    "productionRecipes": "productionRecipe",
    "siegeSupportProfiles": "siegeSupportProfile",
    "maritimeWorkProfiles": "maritimeWorkProfile",
    "storyCampaigns": "storyCampaign",
    "storyFoundations": "storyFoundation",
}
DATA_FIELDS = ("name", "desc")
EVENT_FIELDS = ("title", "text", "desc")
LEXICON_FILE = DATA / "lexicons.js"
LEXICON_LAYERS = ("eras", "governments", "faiths", "cultures")
LEXICON_FORMS = ("one", "other", "title")
# {name}, {money:name} or {money:12}, and the lexicon term placeholders
# {term:id}, {term:id.other}, {term:id.title} and {Term:...} (js/lexicon.js).
TERM_TOKEN = r"[Tt]erm:[a-z][a-z0-9_]*(?:\.(?:one|other|title))?"
TOKEN_RE = re.compile(
    r"\{((?:money:(?:[A-Za-z_][A-Za-z0-9_]*|[-+]?(?:\d+(?:\.\d+)?|\.\d+)))"
    rf"|(?:{TERM_TOKEN})"
    r"|(?:[A-Za-z_][A-Za-z0-9_]*))\}"
)
TERM_RE = re.compile(r"\{[Tt]erm:([a-z][a-z0-9_]*)(?:\.(one|other|title))?\}")
TERM_LIKE_RE = re.compile(r"\{[Tt]erm:[^}]*\}")
EMOJI_BASE = "[\u2600-\u27bf\U0001f000-\U0001faff]"
EMOJI_RE = re.compile(
    f"(?:{EMOJI_BASE})(?:[\ufe0e\ufe0f\U0001f3fb-\U0001f3ff]|"
    f"\u200d(?:{EMOJI_BASE}))*"
)
HTML_TAG_RE = re.compile(r"<[^>]*>")
WORD_RE = re.compile(r"[A-Za-z]")


@dataclasses.dataclass
class Token:
    kind: str
    value: str
    line: int
    pos: int


@dataclasses.dataclass
class Node:
    kind: str
    value: Any
    line: int


def lex_js(text: str) -> list[Token]:
    tokens: list[Token] = []
    i = 0
    line = 1
    n = len(text)
    punct = set("{}[]():,.;=?!+-*/<>&|%^~")
    regex_words = {"return", "throw", "case", "typeof", "void", "delete",
                   "new", "in", "instanceof", "yield", "else", "do", "of"}
    while i < n:
        c = text[i]
        if c in " \t\r":
            i += 1
            continue
        if c == "\n":
            line += 1
            i += 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "/":
            i += 2
            while i < n and text[i] != "\n":
                i += 1
            continue
        if c == "/" and i + 1 < n and text[i + 1] == "*":
            i += 2
            while i + 1 < n and text[i : i + 2] != "*/":
                if text[i] == "\n":
                    line += 1
                i += 1
            i = min(n, i + 2)
            continue
        previous = tokens[-1] if tokens else None
        if c == "/" and (previous is None or
                previous.kind == "ident" and previous.value in regex_words or
                previous.kind == "punct" and previous.value in "(,=:[!&|?{};+-*/%<>~^"):
            # A regex is opaque source, including quotes and apparent calls.
            end = i + 1
            in_class = False
            while end < n and text[end] not in "\r\n":
                if text[end] == "\\":
                    end += 2
                    continue
                if text[end] == "[":
                    in_class = True
                elif text[end] == "]":
                    in_class = False
                elif text[end] == "/" and not in_class:
                    end += 1
                    while end < n and text[end].isalpha():
                        end += 1
                    tokens.append(Token("regex", text[i:end], line, i))
                    i = end
                    break
                end += 1
            else:
                end = None
            if end is not None:
                continue
        if c in ("'", '"'):
            quote = c
            start_line = line
            start = i
            i += 1
            out: list[str] = []
            while i < n:
                c = text[i]
                if c == quote:
                    i += 1
                    break
                if c == "\n":
                    raise ValueError(
                        f"unterminated JavaScript string starting on line {start_line}"
                    )
                if c == "\\" and i + 1 < n:
                    nxt = text[i + 1]
                    if nxt == "\n":
                        line += 1
                        i += 2
                        continue
                    escapes = {
                        "n": "\n",
                        "r": "\r",
                        "t": "\t",
                        "b": "\b",
                        "f": "\f",
                        "v": "\v",
                        "0": "\0",
                        "\\": "\\",
                        "'": "'",
                        '"': '"',
                    }
                    if nxt == "u" and i + 5 < n:
                        try:
                            out.append(chr(int(text[i + 2 : i + 6], 16)))
                            i += 6
                            continue
                        except ValueError:
                            pass
                    if nxt == "x" and i + 3 < n:
                        try:
                            out.append(chr(int(text[i + 2 : i + 4], 16)))
                            i += 4
                            continue
                        except ValueError:
                            pass
                    if nxt == "\n":
                        line += 1
                        i += 2
                        continue
                    out.append(escapes.get(nxt, nxt))
                    i += 2
                    continue
                if c == "\n":
                    line += 1
                out.append(c)
                i += 1
            tokens.append(Token("string", "".join(out), start_line, start))
            continue
        if c.isalpha() or c in "_$":
            start = i
            while i < n and (text[i].isalnum() or text[i] in "_$"):
                i += 1
            tokens.append(Token("ident", text[start:i], line, start))
            continue
        if c.isdigit():
            start = i
            while i < n and (text[i].isdigit() or text[i] in ".xabcdefABCDEF"):
                i += 1
            tokens.append(Token("number", text[start:i], line, start))
            continue
        if c in punct:
            tokens.append(Token("punct", c, line, i))
        i += 1
    return tokens


class Parser:
    def __init__(self, tokens: list[Token], *, strict_objects: bool = False):
        self.tokens = tokens
        self.i = 0
        self.strict_objects = strict_objects

    def peek(self, value: str | None = None) -> Token | None:
        if self.i >= len(self.tokens):
            return None
        token = self.tokens[self.i]
        return token if value is None or token.value == value else None

    def take(self) -> Token:
        token = self.tokens[self.i]
        self.i += 1
        return token

    def parse_value(self) -> Node:
        token = self.peek()
        if token is None:
            return Node("unknown", None, 0)
        if token.kind == "string":
            self.take()
            return Node("string", token.value, token.line)
        if token.kind == "number" or (token.value == "-" and self.i + 1 < len(self.tokens)):
            line = token.line
            bits = []
            if token.value == "-":
                bits.append(self.take().value)
                token = self.peek()
            if token and token.kind == "number":
                bits.append(self.take().value)
            raw = "".join(bits)
            try:
                value: Any = float(raw) if "." in raw else int(raw, 0)
            except ValueError:
                value = raw
            return Node("number", value, line)
        if token.value == "{":
            return self.parse_object()
        if token.value == "[":
            return self.parse_array()
        if token.kind == "ident" and token.value in ("true", "false", "null"):
            self.take()
            return Node("literal", {"true": True, "false": False, "null": None}[token.value], token.line)
        return self.skip_expression()

    def parse_object(self) -> Node:
        start = self.take()
        out: dict[str, Node] = {}
        while self.peek() and not self.peek("}"):
            key_token = self.take()
            if key_token.kind not in ("ident", "string", "number"):
                if self.strict_objects:
                    raise ValueError(f"nonliteral object key at line {key_token.line}")
                self.skip_to_delimiter("}")
                continue
            key = key_token.value
            if not self.peek(":"):
                if self.strict_objects:
                    raise ValueError(f"nonliteral object member at line {key_token.line}")
                self.skip_to_delimiter("}")
                continue
            self.take()
            if self.strict_objects and key in out:
                raise ValueError(f"duplicate literal key {key} at line {key_token.line}")
            out[key] = self.parse_value()
            if self.peek(","):
                self.take()
            elif not self.peek("}"):
                if self.strict_objects:
                    raise ValueError(f"nonliteral object value at line {key_token.line}")
                self.skip_to_delimiter("}")
        if self.peek("}"):
            self.take()
        elif self.strict_objects:
            raise ValueError(f"unterminated literal object at line {start.line}")
        return Node("object", out, start.line)

    def parse_array(self) -> Node:
        start = self.take()
        out: list[Node] = []
        while self.peek() and not self.peek("]"):
            out.append(self.parse_value())
            if self.peek(","):
                self.take()
            elif not self.peek("]"):
                if self.strict_objects:
                    raise ValueError(f"nonliteral array value at line {start.line}")
                self.skip_to_delimiter("]")
        if self.peek("]"):
            self.take()
        elif self.strict_objects:
            raise ValueError(f"unterminated literal array at line {start.line}")
        return Node("array", out, start.line)

    def skip_expression(self) -> Node:
        start = self.peek()
        if start is None:
            return Node("unknown", None, 0)
        depth = {"(": 0, "[": 0, "{": 0}
        closing = {")": "(", "]": "[", "}": "{"}
        strings: list[Node] = []
        while self.peek():
            token = self.peek()
            if token.kind == "string":
                strings.append(Node("string", token.value, token.line))
            if token.value in depth:
                depth[token.value] += 1
            elif token.value in closing:
                opener = closing[token.value]
                if depth[opener] == 0:
                    break
                depth[opener] -= 1
            if token.value == "," and all(value == 0 for value in depth.values()):
                break
            self.take()
        return Node("expression", strings, start.line)

    def skip_to_delimiter(self, closing: str) -> None:
        depth = 0
        while self.peek():
            token = self.peek()
            if token.value in ("{", "[", "("):
                depth += 1
            elif token.value in ("}", "]", ")"):
                if depth == 0 and token.value == closing:
                    return
                depth = max(0, depth - 1)
            elif token.value == "," and depth == 0:
                self.take()
                return
            self.take()


def node_string(node: Node | None) -> str | None:
    return node.value if node and node.kind == "string" else None


def node_object(node: Node | None) -> dict[str, Node] | None:
    return node.value if node and node.kind == "object" else None


def node_array(node: Node | None) -> list[Node] | None:
    return node.value if node and node.kind == "array" else None


def find_assignment(path: Path, owner: str, prop: str) -> Node | None:
    tokens = lex_js(path.read_text(encoding="utf-8"))
    for i in range(len(tokens) - 3):
        if (
            tokens[i].value == owner
            and tokens[i + 1].value == "."
            and tokens[i + 2].value == prop
            and tokens[i + 3].value == "="
        ):
            parser = Parser(tokens)
            parser.i = i + 4
            return parser.parse_value()
    return None


def find_local_assignment(path: Path, variable: str) -> Node | None:
    """Read a literal local initializer without evaluating bookmark builders."""
    tokens = lex_js(path.read_text(encoding="utf-8"))
    for i in range(len(tokens) - 3):
        if (
            tokens[i].value in ("var", "let", "const")
            and tokens[i + 1].value == variable
            and tokens[i + 2].value == "="
        ):
            parser = Parser(tokens)
            parser.i = i + 3
            return parser.parse_value()
    return None


def find_keyed_assignment(path: Path, owner: str, prop: str, key: str,
                          field: str | None = None) -> Node | None:
    tokens = lex_js(path.read_text(encoding="utf-8"))
    for i in range(len(tokens) - 6):
        if (
            tokens[i].value == owner and tokens[i + 1].value == "."
            and tokens[i + 2].value == prop and tokens[i + 3].value == "["
            and tokens[i + 4].kind == "string"
            and tokens[i + 4].value == key and tokens[i + 5].value == "]"
        ):
            position = i + 6
            if field is not None:
                if position + 2 >= len(tokens) or tokens[position].value != "." or tokens[position + 1].value != field:
                    continue
                position += 2
            if tokens[position].value != "=":
                continue
            parser = Parser(tokens)
            parser.i = position + 1
            return parser.parse_value()
    return None


def parse_events(path: Path) -> list[Node]:
    for region_path, region in REGION_FILES:
        if path == region_path:
            declaration = node_object(find_keyed_assignment(
                path, "FBDATA", "bookmarkRegions476", region
            )) or {}
            return (node_array(declaration.get("events")) or []) + parse_event_push(path)
    return parse_event_push(path)


def parse_event_push(path: Path) -> list[Node]:
    """Read the literal events of every call that adds to FBDATA.events.

    Both FBDATA.events.push(event, ...) and
    Array.prototype.push.apply(FBDATA.events, [event, ...]) count. Arguments
    that are not literals, such as a copied event, are left out.
    """
    tokens = lex_js(path.read_text(encoding="utf-8"))
    values = [token.value for token in tokens]
    direct = ["FBDATA", ".", "events", ".", "push", "("]
    applied = ["push", ".", "apply", "(", "FBDATA", ".", "events", ","]
    events: list[Node] = []
    for i in range(len(tokens)):
        parser = Parser(tokens)
        if values[i:i + len(direct)] == direct:
            parser.i = i + len(direct)
            while parser.peek() and not parser.peek(")"):
                events.append(parser.parse_value())
                if parser.peek(","):
                    parser.take()
        elif values[i:i + len(applied)] == applied:
            parser.i = i + len(applied)
            events.extend(node_array(parser.parse_value()) or [])
    return events


def parse_technologies(path: Path) -> list[tuple[str, Node, Node]]:
    """Read compact add(id, name, ..., desc, ...) rows without executing JS."""
    tokens = lex_js(path.read_text(encoding="utf-8"))
    technologies: list[tuple[str, Node, Node]] = []
    for i in range(len(tokens) - 1):
        if tokens[i].value != "add" or tokens[i + 1].value != "(":
            continue
        parser = Parser(tokens)
        parser.i = i + 2
        args: list[Node] = []
        while parser.peek() and not parser.peek(")"):
            args.append(parser.parse_value())
            if parser.peek(","):
                parser.take()
            elif not parser.peek(")"):
                break
        if len(args) < 8:
            continue
        technology_id = node_string(args[0])
        if technology_id:
            technologies.append((technology_id, args[1], args[7]))
    return technologies


def catalogue_literal_maps(path: Path, namespace: str) -> list[tuple[str, Node]]:
    """Read authored catalogue tables, rejecting ambiguous display mutations."""
    registry, prefixes = {
        "tech": ("tech", ("tech_", "techCorrections_")),
        "building": ("buildings", ("buildings_", "buildingCorrections_")),
        "item": ("items", ("items_",)),
        "risePath": ("risePaths", ("risePaths_",)),
    }[namespace]
    tokens = lex_js(path.read_text(encoding="utf-8"))
    maps = []

    def member(position: int) -> tuple[str | None, int]:
        if (position + 1 < len(tokens) and tokens[position].value == "."
                and tokens[position + 1].kind == "ident"):
            return tokens[position + 1].value, position + 2
        if (position + 2 < len(tokens) and tokens[position].value == "["
                and tokens[position + 2].value == "]"):
            return tokens[position + 1].value, position + 3
        return None, position

    for i in range(len(tokens) - 3):
        if (tokens[i].kind != "ident" or tokens[i].value != "FBDATA"
                or tokens[i + 1].value != "." or tokens[i + 2].kind != "ident"):
            continue
        table = tokens[i + 2].value
        if table == registry:
            # A later field/faith-branch assignment must not silently override
            # the final literal definition that supplies translation hashes.
            _, j = member(i + 3)
            field, j = member(j)
            _, j = member(j)
            if (field in DATA_FIELDS and j < len(tokens) and tokens[j].value == "="
                    and (j + 1 == len(tokens) or tokens[j + 1].value != "=")):
                raise ValueError(f"unsupported {registry} display override in {path.name}:"
                                 f"{tokens[i].line}; use one complete correction map")
        if (not any(re.fullmatch(re.escape(prefix) + r"[A-Za-z0-9_]+", table)
                    for prefix in prefixes) or tokens[i + 3].value != "="
                or i + 4 < len(tokens) and tokens[i + 4].value == "="):
            continue
        parser = Parser(tokens, strict_objects=True)
        parser.i = i + 4
        declaration = parser.parse_value()
        if (declaration.kind != "object" or parser.peek() is not None
                and parser.peek().value not in (";", ",", ")")):
            raise ValueError(f"{path.name}: {table} must be a literal object")
        maps.append((table, declaration))
    return maps


def extract_catalogue_displays(inv: Inventory, namespace: str) -> None:
    """Resolve complete additions/corrections before publishing display aliases."""
    definitions: dict[str, tuple[dict[str, Node], Path]] = {}
    if namespace == "tech":
        for item_id, name, desc in parse_technologies(TECHNOLOGY_FILE):
            if item_id in definitions:
                raise ValueError(f"duplicate tech definition {item_id}")
            definitions[item_id] = ({"name": name, "desc": desc}, TECHNOLOGY_FILE)
        pattern, correction_prefix = "technology_*.js", "techCorrections_"
        base = TECHNOLOGY_FILE
    else:
        base = DATA / "map_data.js"
        registry = "items" if namespace == "item" else "buildings"
        root = node_object(find_assignment(base, "FBDATA", registry)) or {}
        definitions.update((item_id, (node_object(node) or {}, base))
                           for item_id, node in root.items())
        pattern = registry + "_*.js"
        # Items take additions only; no item correction table is read.
        correction_prefix = "itemCorrections_" if namespace == "item" else "buildingCorrections_"

    additions, corrections = [], []
    # Include base files in the mutation audit, but supplements alone own maps.
    catalogue_literal_maps(base, namespace)
    for path in sorted(DATA.glob(pattern)):
        for table, declaration in catalogue_literal_maps(path, namespace):
            target = corrections if table.startswith(correction_prefix) else additions
            for item_id, node in declaration.value.items():
                definition = node_object(node)
                if definition is None:
                    raise ValueError(f"{path.name}: {table}.{item_id} must be a literal definition")
                for field in DATA_FIELDS:
                    display = definition.get(field)
                    branches = branch_records(display)
                    if (not branches or display.kind == "object" and
                            len(branches) != len(display.value)):
                        raise ValueError(f"{path.name}: {table}.{item_id}.{field}"
                                         " must contain literal display strings")
                target.append((item_id, definition, path))

    for item_id, definition, path in additions:
        if item_id in definitions:
            raise ValueError(f"duplicate {namespace} definition {item_id} in {path.name}")
        definitions[item_id] = (definition, path)
    corrected = set()
    for item_id, definition, path in corrections:
        if item_id not in definitions:
            raise ValueError(f"correction of missing {namespace} definition {item_id} in {path.name}")
        if item_id in corrected:
            raise ValueError(f"duplicate {namespace} correction owner {item_id} in {path.name}")
        corrected.add(item_id)
        definitions[item_id] = (definition, path)

    for item_id, (definition, path) in definitions.items():
        rel = path.relative_to(ROOT).as_posix()
        for field in DATA_FIELDS:
            for branch, record, line in branch_records(definition.get(field)):
                inv.add(f"{namespace}.{item_id}.{field}.{branch}", record, f"{rel}:{line}",
                        f"{namespace} {item_id}, {field}, faith branch {branch}.",
                        TOKEN_RE.findall(record["text"]))


def stable_json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def fnv1a_utf16(text: str) -> str:
    h = 2166136261
    raw = text.encode("utf-16-le", "surrogatepass")
    for i in range(0, len(raw), 2):
        unit = raw[i] | (raw[i + 1] << 8)
        h ^= unit
        h = (h * 16777619) & 0xFFFFFFFF
    return f"{h:08x}"


def tokens_of(record: dict[str, Any]) -> list[str]:
    found: set[str] = set()

    def walk(value: Any) -> None:
        if isinstance(value, str):
            found.update(TOKEN_RE.findall(value))
        elif isinstance(value, dict):
            for child in value.values():
                walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)

    walk(record)
    return sorted(found)


def token_instances(record: dict[str, Any]) -> list[str]:
    found: list[str] = []

    def walk(value: Any) -> None:
        if isinstance(value, str):
            found.extend(TOKEN_RE.findall(value))
        elif isinstance(value, dict):
            for child in value.values():
                walk(child)
        elif isinstance(value, list):
            for child in value:
                walk(child)

    walk(record)
    return sorted(found)


def source_hash(record: dict[str, Any]) -> str:
    canonical = {
        "record": record,
        "schema": HASH_SCHEMA,
        "tokens": tokens_of(record),
    }
    return f"h{HASH_SCHEMA}-{fnv1a_utf16(stable_json(canonical))}"


def source_key(text: str) -> str:
    return f"src.{fnv1a_utf16(text)}"


def ui_context_key(context: str, text: str) -> str:
    encoded = urllib.parse.quote(context, safe="-_.!~*'()")
    return f"ui@{encoded}:{text}"


def branch_records(node: Node | None) -> list[tuple[str, dict[str, Any], int]]:
    if node is None:
        return []
    if node.kind == "string":
        return [("default", {"text": node.value}, node.line)]
    obj = node_object(node)
    if obj is None:
        return []
    result: list[tuple[str, dict[str, Any], int]] = []
    for branch, child in obj.items():
        if child.kind == "string":
            result.append((branch, {"text": child.value}, child.line))
    return result


def literal_value(node: Node) -> Any:
    if node.kind == "object":
        return {key: literal_value(child) for key, child in node.value.items()}
    return node.value if node.kind == "string" else None


def event_records(node: Node | None) -> list[tuple[str, dict[str, Any], int]]:
    """Read event text: a string, a forms selector, or either per faith branch."""
    obj = node_object(node)
    if obj is None:
        return branch_records(node)
    branches = {"default": node} if "forms" in obj else obj
    result: list[tuple[str, dict[str, Any], int]] = []
    for branch, child in branches.items():
        if child.kind == "string":
            result.append((branch, {"text": child.value}, child.line))
            continue
        forms = (node_object(child) or {}).get("forms")
        if forms is not None:
            result.append((branch, {"forms": literal_value(forms)}, child.line))
    return result


def looks_translatable(text: str) -> bool:
    text = html.unescape(text).strip()
    if not text or not WORD_RE.search(text):
        return False
    # Incomplete HTML builders and CSS selectors are code, not display text.
    # Complete tags have already been stripped by html_segments(); a surviving
    # angle bracket means the literal was only one concatenated markup piece.
    if "<" in text or ">" in text:
        return False
    if re.search(
        r"""(?:^|[\s"'])(?:id|class|style|value|step|min|max|type|name|title|"""
        r"""placeholder|src|href|accept|role|data-[\w-]+|aria-[\w-]+)\s*=""",
        text,
        flags=re.I,
    ):
        return False
    if text.startswith(("#", ".")):
        return False
    if re.match(r"^[a-z][a-z0-9_-]*\[", text):
        return False
    if re.search(r"\.(?:css|html|js|json|md|cmd|ps1)\b", text, flags=re.I):
        return False
    if re.fullmatch(r"[a-z0-9_.:/-]+", text):
        return False
    if re.fullmatch(r"[A-Za-z]{1,3}", text) and text not in {"AD"}:
        return False
    if text.startswith(("#", ".", "[", "{")) and " " not in text:
        return False
    if any(fragment in text for fragment in ("querySelector", "localStorage", "data-", "aria-")):
        return False
    if re.fullmatch(r"(?:rgb|hsl)a?\([^)]*\)", text):
        return False
    if text in {
        "string", "object", "function", "number", "boolean", "undefined",
        "file:", "http:", "https:", "click", "input", "change", "keydown",
        "afterbegin", "hidden", "active", "selected", "checked",
        "use strict", "DOMContentLoaded", "BUTTON", "INPUT", "SCRIPT", "STYLE",
        "TEXTAREA",
    }:
        return False
    return bool(
        re.search(r"\s", text)
        or re.search(r"[.!?…—:;()]", text)
        or text[:1].isupper()
        or EMOJI_RE.search(text)
    )


NON_DISPLAY_HTML_RE = re.compile(
    r"<(script|style)\b[^>]*>.*?</\1\s*>",
    flags=re.I | re.S,
)


def strip_non_display_html(value: str) -> str:
    return NON_DISPLAY_HTML_RE.sub(
        lambda match: re.sub(r"[^\r\n]", " ", match.group(0)),
        value,
    )


def html_segments(value: str) -> Iterable[str]:
    if "<" not in value:
        yield value
        return
    cleaned = strip_non_display_html(value)
    for chunk in HTML_TAG_RE.split(cleaned):
        chunk = html.unescape(chunk).strip()
        chunk = re.sub(r"\s+", " ", chunk)
        if chunk:
            yield chunk


def strip_line(location: str) -> str:
    """Drop a trailing ':<line>' so manifest locations stay stable across edits that
    only shift line numbers — that is what kept churning tools/i18n_manifest.json (a
    3-line insert rewrote hundreds of location values) and made every parallel branch
    collide on it. The owner key already identifies the record; the file is the useful
    part. Locations become file-only and only change when a string moves between files."""
    head, sep, tail = location.rpartition(":")
    return head if sep and tail.isdigit() else location


class Inventory:
    def __init__(self) -> None:
        self.entries: dict[str, dict[str, Any]] = {}
        self.meta: dict[str, dict[str, Any]] = {}
        self.alias_locations: dict[str, list[str]] = {}

    def add(
        self,
        key: str,
        record: dict[str, Any],
        location: str,
        context: str,
        glossary: Iterable[str] = (),
    ) -> None:
        location = strip_line(location)
        old = self.entries.get(key)
        if old is not None and old != record:
            raise ValueError(f"colliding source key {key}: {old!r} != {record!r}")
        self.entries[key] = record
        self.meta[key] = {
            "source": record,
            "location": location,
            "context": context,
            "glossary": sorted(set(glossary)),
        }
        # The runtime looks up a selector by its canonical JSON, so an event
        # copied under a new id still finds the original's translation.
        text = record["text"] if "text" in record else stable_json(record.get("forms"))
        if isinstance(text, str):
            alias = source_key(text)
            alias_record = self.entries.get(alias)
            if alias_record is not None and alias_record != record:
                raise ValueError(
                    f"colliding source alias {alias}: {alias_record!r} != {record!r}"
                )
            self.entries[alias] = record
            locations = self.alias_locations.setdefault(alias, [])
            if location not in locations:
                locations.append(location)

    def finish_alias_meta(self) -> None:
        for key, locations in self.alias_locations.items():
            self.meta[key] = {
                "source": self.entries[key],
                "location": locations[:12],
                "context": "Generated exact-English source alias used by display chokepoints.",
                "glossary": [],
            }


def extract_terrain_1204(inv: Inventory) -> None:
    """Read date-owned district presentation without executing its composer."""
    source = DATA / "bookmark_1204_terrain.js"
    rel = source.relative_to(ROOT).as_posix()
    terrain = node_object(find_assignment(source, "FBDATA", "bookmarkTerrain1204")) or {}
    for table, namespace in (("provinces", "province"), ("realms", "realm")):
        for row_node in node_array(terrain.get(table)) or []:
            row = node_object(row_node) or {}
            row_id = node_string(row.get("id"))
            if not row_id:
                continue
            for branch, record, line in branch_records(row.get("name")):
                inv.add(f"{namespace}.1204.{row_id}.name.{branch}", record,
                        f"{rel}:{line}", "Spring 1204 district display name.", ())
    for province_id, layout_node in (node_object(terrain.get("layouts")) or {}).items():
        for site_node in node_array(layout_node) or []:
            site = node_object(site_node) or {}
            site_id = node_string(site.get("site"))
            if not site_id:
                continue
            for branch, record, line in branch_records(site.get("name")):
                inv.add(f"settlement.1204.{site_id}.name.{branch}", record,
                        f"{rel}:{line}", f"Spring 1204 district {province_id}, site display name.", ())
    for profile_id, profile_node in (node_object(terrain.get("constituencies")) or {}).items():
        profile = node_object(profile_node) or {}
        for member_node in node_array(profile.get("members")) or []:
            member = node_object(member_node) or {}
            member_id = node_string(member.get("id"))
            if not member_id:
                continue
            for branch, record, line in branch_records(member.get("name")):
                inv.add(f"constituencyMember.{profile_id}.{member_id}.name.{branch}", record,
                        f"{rel}:{line}", "Local represented interest.", TOKEN_RE.findall(record["text"]))
    for row_node in node_array(terrain.get("starts")) or []:
        row = node_object(row_node) or {}
        row_id = node_string(row.get("id"))
        if not row_id:
            continue
        for field in ("name", "diff", "desc", "intro", "intro_f", "intro_muslim", "intro_other"):
            for branch, record, line in branch_records(row.get(field)):
                inv.add(f"scenario.{row_id}.{field}.{branch}", record, f"{rel}:{line}",
                        f"New-game scenario {row_id}, {field}.", TOKEN_RE.findall(record["text"]))
        for preset_id, preset_node in (node_object(row.get("familyPresets")) or {}).items():
            preset = node_object(preset_node) or {}
            for field in ("name", "diff", "desc"):
                for branch, record, line in branch_records(preset.get(field)):
                    inv.add(f"scenario.{row_id}.familyPresets.{preset_id}.{field}.{branch}", record,
                            f"{rel}:{line}", f"New-game scenario {row_id}, family preset {preset_id}, {field}.",
                            TOKEN_RE.findall(record["text"]))


def extract_geography_additions(inv: Inventory) -> None:
    """Read physical display labels without evaluating geography composers."""
    for source in sorted(DATA.glob("geography_*.js")):
        rel = source.relative_to(ROOT).as_posix()
        for seed_node in node_array(find_local_assignment(source, "PROVINCE_ADDITIONS")) or []:
            seed = node_object(seed_node) or {}
            seed_id = node_string(seed.get("id"))
            if not seed_id:
                continue
            for branch, record, line in branch_records(seed.get("name")):
                inv.add(f"province.{seed_id}.name.{branch}", record, f"{rel}:{line}",
                        "Physical scenery label; habitation is declared separately.", ())


def revision_literal_tables(source: Path) -> list[tuple[str, Node]]:
    """Flat regional files require an explicit, entirely inert display owner."""
    flat = re.fullmatch(r"bookmark_(\d+)_(?:region_b\d{2}|courts(?:_[a-z]+)?)", source.stem)
    court = re.fullmatch(r"bookmark_(\d+)_courts(?:_[a-z]+)?", source.stem)
    tokens = lex_js(source.read_text(encoding="utf-8"))
    declarations = []
    seen = set()

    def literal(node: Node) -> bool:
        if node.kind == "object":
            return all(literal(value) for value in node.value.values())
        if node.kind == "array":
            return all(literal(value) for value in node.value)
        return node.kind in ("string", "number", "literal")

    def require_rows(content: dict[str, Node], table: str, identity: str) -> None:
        if table not in content:
            return
        rows = node_array(content[table])
        if rows is None or any(not node_string((node_object(row) or {}).get(identity))
                               for row in rows):
            raise ValueError(f"{source.name}: {table} requires literal {identity} owners")
        ids = [node_string(row.value[identity]) for row in rows]
        if len(set(ids)) != len(ids):
            raise ValueError(f"{source.name}: duplicate {table} {identity}")

    def display(record: dict[str, Node], fields: tuple[str, ...] = ("name",)) -> None:
        for field in fields:
            node = record.get(field)
            if node is not None and (not branch_records(node) or
                    node.kind == "object" and len(branch_records(node)) != len(node.value)):
                raise ValueError(f"{source.name}: {field} requires literal display strings")

    for i in range(len(tokens) - 3):
        if (tokens[i].kind != "ident"
                or [token.value for token in tokens[i:i + 2]] != ["FBDATA", "."]
                or tokens[i + 2].kind != "ident"
                or not re.fullmatch(r"bookmarkRevisionContent_[A-Za-z0-9_]+", tokens[i + 2].value)
                or tokens[i + 3].value != "="):
            continue
        owner = tokens[i + 2].value
        if not flat and owner in seen:
            continue
        parser = Parser(tokens, strict_objects=bool(flat))
        parser.i = i + 4
        declaration = parser.parse_value()
        if flat:
            content = node_object(declaration) or {}
            if (owner in seen or declaration.kind != "object" or not literal(declaration)
                    or parser.peek() is not None and parser.peek().value != ";"
                    or node_string(content.get("bookmarkId")) != flat.group(1)
                    or not node_string(content.get("revision"))):
                raise ValueError(f"{source.name}: invalid literal revision owner {owner}")
            allowed = {"bookmarkId", "revision", "provinces", "realms", "duchies",
                       "kingdoms", "empires", "cultures", "layouts", "governmentForms",
                       "administrationProfiles", "aristocraticProfiles", "legalTraditions", "climate", "climates"}
            if content.keys() - allowed:
                raise ValueError(f"{source.name}: unsupported regional tables: "
                                 + ", ".join(sorted(content.keys() - allowed)))
            if court and content.keys() - {"bookmarkId", "revision", "realms", "governmentForms",
                                          "administrationProfiles", "aristocraticProfiles"}:
                raise ValueError(f"{source.name}: unsupported court tables")
            for table in ("provinces", "realms"):
                require_rows(content, table, "id")
                for row in node_array(content.get(table)) or []:
                    record = node_object(row) or {}
                    display(record)
                    if "names" in record and node_array(record["names"]) is None:
                        raise ValueError(f"{source.name}: names requires a literal array")
                    for dated in node_array(record.get("names")) or []:
                        if node_object(dated) is None or "name" not in dated.value:
                            raise ValueError(f"{source.name}: dated names require literal records")
                        display(node_object(dated) or {})
            for table in allowed - {"bookmarkId", "revision", "provinces", "realms"}:
                if table in content and node_object(content[table]) is None:
                    raise ValueError(f"{source.name}: {table} requires a literal map")
            for slots in (node_object(content.get("layouts")) or {}).values():
                require_rows({"slots": slots}, "slots", "site")
                for slot in node_array(slots) or []:
                    display(node_object(slot) or {})
            for table in ("duchies", "kingdoms", "empires", "cultures",
                          "administrationProfiles", "aristocraticProfiles", "legalTraditions"):
                for row in (node_object(content.get(table)) or {}).values():
                    if node_object(row) is None:
                        raise ValueError(f"{source.name}: {table} requires literal records")
                    display(row.value, ("name", "desc") if table == "administrationProfiles"
                            else ("name",))
            for profile in (node_object(content.get("aristocraticProfiles")) or {}).values():
                require_rows(node_object(profile) or {}, "interests", "id")
                for member in node_array(profile.value.get("interests")) or []:
                    display(node_object(member) or {})
            for form in (node_object(content.get("governmentForms")) or {}).values():
                if node_object(form) is None:
                    raise ValueError(f"{source.name}: governmentForms requires literal records")
                profile = (node_object(form) or {}).get("selectionProfile")
                if profile is not None and node_object(profile) is None:
                    raise ValueError(f"{source.name}: selectionProfile requires a literal map")
                require_rows(node_object(profile) or {}, "members", "id")
                for member in node_array((node_object(profile) or {}).get("members")) or []:
                    display(node_object(member) or {})
                    name = member.value.get("name")
                    if name is not None and name.kind != "string":
                        raise ValueError(f"{source.name}: selection member name requires a string")
        seen.add(owner)
        declarations.append((owner, declaration))
    if flat and not declarations:
        raise ValueError(f"{source.name}: missing literal bookmarkRevisionContent owner")
    return declarations


def extract_bookmark_revision_content(inv: Inventory) -> None:
    """Read literal revision-owned presentation tables, never their composers."""
    for source in sorted(DATA.glob("bookmark_*.js")):
        rel = source.relative_to(ROOT).as_posix()
        for owner, declaration in revision_literal_tables(source):
            content = node_object(declaration) or {}
            bookmark = node_string(content.get("bookmarkId"))
            revision = node_string(content.get("revision"))
            if not bookmark or not revision:
                continue
            # Court shards replace scaffold declarations. Their file and world
            # revision may change, but the existing realm display owner does not.
            court = re.fullmatch(r"bookmark_(\d+)_courts(?:_[a-z]+)?", source.stem)
            scope = bookmark if court else bookmark + "." + revision

            def label(namespace, identity, node):
                for branch, record, line in branch_records(node):
                    inv.add(f"{namespace}.{identity}.name.{branch}", record,
                            f"{rel}:{line}", "Revision-owned display label.", ())

            for table, kind in (("provinces", "province"), ("realms", "realm")):
                for item_node in node_array(content.get(table)) or []:
                    item = node_object(item_node) or {}
                    identity = node_string(item.get("id"))
                    if identity:
                        label(kind, scope + "." + identity, item.get("name"))
                        for index, dated_node in enumerate(node_array(item.get("names")) or []):
                            dated = node_object(dated_node) or {}
                            for branch, record, line in branch_records(dated.get("name")):
                                inv.add(f"{kind}.{scope}.{identity}.name.dated.{index}.{branch}",
                                        record, f"{rel}:{line}", "Revision-owned dated label.", ())
            for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"),
                                ("empires", "empire"), ("cultures", "culture")):
                for identity, item_node in (node_object(content.get(table)) or {}).items():
                    item = node_object(item_node) or {}
                    label(kind, identity if kind == "culture" else scope + "." + identity,
                          item.get("name"))
            for slots in (node_object(content.get("layouts")) or {}).values():
                for slot_node in node_array(slots) or []:
                    slot = node_object(slot_node) or {}
                    identity = node_string(slot.get("site"))
                    if identity:
                        label("settlement", scope + "." + identity, slot.get("name"))
            for form_id, form_node in (node_object(content.get("governmentForms")) or {}).items():
                form = node_object(form_node) or {}
                profile = node_object(form.get("selectionProfile")) or {}
                for member_node in node_array(profile.get("members")) or []:
                    member = node_object(member_node) or {}
                    member_id = node_string(member.get("id"))
                    if member_id:
                        for _, record, line in branch_records(member.get("name")):
                            inv.add(f"governmentSelection.{form_id}.member.{member_id}.name.default",
                                    record, f"{rel}:{line}", "Government selection presentation.",
                                    TOKEN_RE.findall(record["text"]))
            for identity, record in (node_object(content.get("legalTraditions")) or {}).items():
                label("legalTradition", identity, (node_object(record) or {}).get("name"))
            for table, namespace in (("administrationProfiles", "administrationProfile"),
                                     ("aristocraticProfiles", "aristocraticProfile")):
                for profile_id, profile_node in (node_object(content.get(table)) or {}).items():
                    profile = node_object(profile_node) or {}
                    label(namespace, profile_id, profile.get("name"))
                    if table == "administrationProfiles":
                        for branch, record, line in branch_records(profile.get("desc")):
                            inv.add(f"{namespace}.{profile_id}.desc.{branch}", record,
                                    f"{rel}:{line}", "Dated administration description.",
                                    TOKEN_RE.findall(record["text"]))
                    else:
                        for member_node in node_array(profile.get("interests")) or []:
                            member = node_object(member_node) or {}
                            member_id = node_string(member.get("id"))
                            if member_id:
                                label("aristocraticInterest", profile_id + "." + member_id,
                                      member.get("name"))


def extract_revision_content(inv: Inventory) -> None:
    """Read literal date-owned revision labels without running their composers."""
    for source in sorted(DATA.glob("bookmark_*.js")):
        content = node_object(find_local_assignment(source, "REVISION_CONTENT")) or {}
        bookmark_id = node_string(content.get("bookmarkId"))
        revision_id = node_string(content.get("revisionId"))
        if not bookmark_id or not revision_id:
            continue
        rel = source.relative_to(ROOT).as_posix()

        def label(owner: str, node: Node | None) -> None:
            for branch, record, line in branch_records(node):
                inv.add(f"{owner}.name.{branch}", record, f"{rel}:{line}",
                        "Date-owned world revision display label.", TOKEN_RE.findall(record["text"]))

        for table, kind in (("provinces", "province"), ("realms", "realm")):
            for row_node in node_array(content.get(table)) or []:
                row = node_object(row_node) or {}
                row_id = node_string(row.get("id"))
                if row_id:
                    label(f"{kind}.{bookmark_id}.{revision_id}.{row_id}", row.get("name"))
        for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"), ("empires", "empire")):
            for row_id, row_node in (node_object(content.get(table)) or {}).items():
                label(f"{kind}.{bookmark_id}.{revision_id}.{row_id}",
                      (node_object(row_node) or {}).get("name"))
        for county_id, rows in (node_object(content.get("settlementLayout")) or {}).items():
            for index, row_node in enumerate(node_array(rows) or []):
                row = node_object(row_node) or {}
                site_id = node_string(row.get("site")) or f"{county_id}.{index}"
                label(f"settlement.{bookmark_id}.{revision_id}.{site_id}", row.get("name"))
        for profile_id, profile_node in (node_object(content.get("constituencyProfiles")) or {}).items():
            for member_node in node_array((node_object(profile_node) or {}).get("members")) or []:
                member = node_object(member_node) or {}
                member_id = node_string(member.get("id"))
                if member_id:
                    label(f"constituencyMember.{profile_id}.{member_id}", member.get("name"))


def extract_scaffold_regions(inv: Inventory) -> None:
    """Read inert regional literals without registering or executing a world."""
    for path in sorted(DATA.glob("bookmark_*_scaffold_*.js")):
        match = re.fullmatch(r"bookmark_(\d+)_scaffold_[a-z]+", path.stem)
        if not match:
            continue
        bookmark_id = match.group(1)
        owner = "bookmarkRegions" + bookmark_id
        tokens = lex_js(path.read_text(encoding="utf-8"))
        rel = path.relative_to(ROOT).as_posix()
        for i in range(len(tokens) - 6):
            if ([token.value for token in tokens[i:i + 4]] != ["FBDATA", ".", owner, "."]
                    or tokens[i + 4].kind != "ident" or tokens[i + 5].value != "="):
                continue
            parser = Parser(tokens)
            parser.i = i + 6
            declaration = node_object(parser.parse_value()) or {}
            for table, kind in (("provinces", "province"), ("realms", "realm")):
                for item_node in node_array(declaration.get(table)) or []:
                    item = node_object(item_node) or {}
                    item_id = node_string(item.get("id"))
                    if not item_id:
                        continue
                    for branch, record, line in branch_records(item.get("name")):
                        inv.add(f"{kind}.{bookmark_id}.{item_id}.name.{branch}", record,
                                f"{rel}:{line}", "Regional first-pass display name.", ())
                    for index, dated_node in enumerate(node_array(item.get("names")) or []):
                        dated = node_object(dated_node) or {}
                        for branch, record, line in branch_records(dated.get("name")):
                            inv.add(f"{kind}.{bookmark_id}.{item_id}.name.dated.{index}.{branch}", record,
                                    f"{rel}:{line}", "Dated regional display name.", ())
            for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"), ("empires", "empire")):
                for item_id, item_node in (node_object(declaration.get(table)) or {}).items():
                    item = node_object(item_node) or {}
                    for branch, record, line in branch_records(item.get("name")):
                        inv.add(f"{kind}.{bookmark_id}.{item_id}.name.{branch}", record,
                                f"{rel}:{line}", "Regional first-pass title name.", ())
            layouts = {**(node_object(declaration.get("layouts")) or {}),
                       **(node_object(declaration.get("settlementLayouts")) or {})}
            for county_id, layout_node in layouts.items():
                for index, slot_node in enumerate(node_array(layout_node) or []):
                    slot = node_object(slot_node) or {}
                    site_id = node_string(slot.get("site")) or f"{county_id}.{index}"
                    for branch, record, line in branch_records(slot.get("name")):
                        inv.add(f"settlement.{bookmark_id}.{site_id}.name.{branch}", record,
                                f"{rel}:{line}", "Regional first-pass settlement name.", ())
            for table, namespace in (("administrationProfiles", "administrationProfile"),
                                     ("aristocraticProfiles", "aristocraticProfile")):
                for profile_id, profile_node in (node_object(declaration.get(table)) or {}).items():
                    profile = node_object(profile_node) or {}
                    for branch, record, line in branch_records(profile.get("name")):
                        inv.add(f"{namespace}.{profile_id}.name.{branch}", record,
                                f"{rel}:{line}", "Staged regional court policy name.", ())
                    if table == "aristocraticProfiles":
                        for interest_node in node_array(profile.get("interests")) or []:
                            interest = node_object(interest_node) or {}
                            interest_id = node_string(interest.get("id"))
                            if not interest_id:
                                continue
                            for branch, record, line in branch_records(interest.get("name")):
                                inv.add(f"aristocraticInterest.{profile_id}.{interest_id}.name.{branch}",
                                        record, f"{rel}:{line}", "Staged regional provincial interest.", ())


def extract_building_profiles(inv: Inventory, data: Path = DATA) -> None:
    sources = [(data / "building_profiles.js", "buildingProfiles")]
    for path in sorted(set(data.glob("building_profiles_*.js")) | set(data.glob("buildings_*.js"))):
        sources.extend((path, match.group(1)) for match in re.finditer(
            r"FBDATA\.((?:buildingProfiles|siteResourceProfiles)_[A-Za-z0-9_]+)\s*=", path.read_text(encoding="utf-8")))
    for path, table in sources:
        namespace = "siteResourceProfile" if table.startswith("siteResourceProfiles_") else "buildingProfile"
        profiles = node_object(find_assignment(path, "FBDATA", table)) or {}
        for profile_id, profile_node in profiles.items():
            item = node_object(profile_node) or {}
            for field in ("name", "desc"):
                for branch, record, line in branch_records(item.get(field)):
                    inv.add(f"{namespace}.{profile_id}.{field}.{branch}", record,
                            f"data/{path.name}:{line}", "Construction profile display.",
                            TOKEN_RE.findall(record["text"]))


def extract_production_supplements(inv: Inventory, data: Path | None = None) -> None:
    """Read additive literal production tables without running their composers."""
    data = DATA if data is None else data
    for registry, namespace in (("productionGoods", "productionGood"),
                                ("productionRecipes", "productionRecipe")):
        base = data / "production.js"
        seen = set(node_object(find_assignment(base, "FBDATA", registry)) or {}) if base.exists() else set()
        for path in sorted(data.glob("production_*.js")):
            tokens = lex_js(path.read_text(encoding="utf-8"))
            for i in range(len(tokens) - 4):
                if (tokens[i].value != "FBDATA" or tokens[i + 1].value != "."
                        or not re.fullmatch(registry + r"_[A-Za-z0-9_]+", tokens[i + 2].value)
                        or tokens[i + 3].value != "=" or tokens[i + 4].value == "="):
                    continue
                parser = Parser(tokens, strict_objects=True)
                parser.i = i + 4
                declaration = parser.parse_value()
                table = node_object(declaration)
                if table is None or parser.peek() is not None and parser.peek().value != ";":
                    raise ValueError(f"{path.name}: production supplement must be a literal map")
                for item_id, item_node in table.items():
                    if item_id in seen:
                        raise ValueError(f"duplicate {registry} definition {item_id} in {path.name}")
                    seen.add(item_id)
                    item = node_object(item_node) or {}
                    fields = ("name", "desc", "fallback") if registry == "productionRecipes" else ("name", "desc")
                    for field in fields:
                        display = item.get(field)
                        if display is None and field != "name":
                            continue
                        branches = branch_records(display)
                        if (not branches or display.kind not in ("string", "object")
                                or display.kind == "object" and len(branches) != len(display.value)):
                            raise ValueError(f"{path.name}: {item_id}.{field} needs literal display text")
                        for branch, record, line in branches:
                            inv.add(f"{namespace}.{item_id}.{field}.{branch}", record,
                                    f"data/{path.name}:{line}", "Additive production display.",
                                    TOKEN_RE.findall(record["text"]))


def extract_structured(inv: Inventory) -> None:
    extract_production_supplements(inv)
    extract_building_profiles(inv)
    extract_scaffold_regions(inv)
    extract_geography_additions(inv)
    extract_bookmark_revision_content(inv)
    extract_revision_content(inv)
    extract_terrain_1204(inv)
    for path in EVENT_FILES + [path for path, _ in REGION_FILES]:
        rel = path.relative_to(ROOT).as_posix()
        for event_node in parse_events(path):
            event = node_object(event_node)
            if not event:
                continue
            event_id = node_string(event.get("id"))
            if not event_id:
                continue
            for field in EVENT_FIELDS:
                for branch, record, line in event_records(event.get(field)):
                    inv.add(
                        f"event.{event_id}.{field}.{branch}",
                        record,
                        f"{rel}:{line}",
                        f"Event {event_id}, {field}, faith branch {branch}.",
                        tokens_of(record),
                    )
            options = node_array(event.get("options")) or []
            for index, option_node in enumerate(options):
                option = node_object(option_node) or {}
                base = f"event.{event_id}.options.{index}"
                for field in ("label", "desc"):
                    for branch, record, line in event_records(option.get(field)):
                        inv.add(
                            f"{base}.{field}.{branch}",
                            record,
                            f"{rel}:{line}",
                            f"Event {event_id}, authored option {index}, {field}, branch {branch}.",
                            tokens_of(record),
                        )
                for outcome_name in ("success", "failure"):
                    outcome = node_object(option.get(outcome_name)) or {}
                    for branch, record, line in event_records(outcome.get("text")):
                        inv.add(
                            f"{base}.{outcome_name}.text.{branch}",
                            record,
                            f"{rel}:{line}",
                            f"Event {event_id}, authored option {index}, {outcome_name} text, branch {branch}.",
                            tokens_of(record),
                        )
                for effect_path, effect_node in (
                    ("effects", option.get("effects")),
                    ("success.effects", (node_object(option.get("success")) or {}).get("effects")),
                    ("failure.effects", (node_object(option.get("failure")) or {}).get("effects")),
                ):
                    effects = node_object(effect_node) or {}
                    for branch, record, line in event_records(effects.get("log")):
                        inv.add(
                            f"{base}.{effect_path}.log.{branch}",
                            record,
                            f"{rel}:{line}",
                            f"Durable event log for {event_id}, authored option {index}, {effect_path}.",
                            tokens_of(record),
                        )

    tournament_path = ROOT / "data" / "tournaments.js"
    tournament = node_object(find_assignment(tournament_path, "FBDATA", "tournaments")) or {}
    for group in ("scales", "programmes", "tracks", "tactics"):
        for item_id, item_node in (node_object(tournament.get(group)) or {}).items():
            item = node_object(item_node) or {}
            for field in ("name", "desc"):
                for branch, record, line in branch_records(item.get(field)):
                    inv.add(f"tournament_{group}.{item_id}.{field}.{branch}", record,
                            f"data/tournaments.js:{line}", f"Games {group} {item_id}, {field}.",
                            TOKEN_RE.findall(record["text"]))

    ambition_path = ROOT / "data" / "ambitions.js"
    ambition_sources = [(ambition_path, "historicalAmbitions"),
                        (DATA / "bookmark_451_presentation.js", "bookmarkAmbitions451")]
    ambition_entries = [(source, item) for source, table in ambition_sources
                        for item in node_array(find_assignment(source, "FBDATA", table)) or []]
    for ambition_path, item_node in ambition_entries:
        ambition_rel = ambition_path.relative_to(ROOT).as_posix()
        item = node_object(item_node) or {}
        item_id = node_string(item.get("id"))
        if not item_id:
            continue
        for field in ("name", "desc"):
            for branch, record, line in branch_records(item.get(field)):
                inv.add(f"ambition.{item_id}.{field}.{branch}", record,
                        f"{ambition_rel}:{line}", f"Historical ambition {item_id}, {field}.",
                        TOKEN_RE.findall(record["text"]))

        for branch, record, line in branch_records(item.get("news")):
            inv.add(f"news.ambition.{item_id}", record,
                    f"{ambition_rel}:{line}", f"Historical foundation announcement {item_id}.",
                    TOKEN_RE.findall(record["text"]))

    for item_id, item_node in (node_object(find_assignment(DATA / "actions.js", "FBDATA", "deedRoutines")) or {}).items():
        message = node_object((node_object(item_node) or {}).get("message")) or {}
        key = node_string(message.get("key"))
        for branch, record, line in branch_records(message.get("text")):
            if key:
                inv.add(key, record, f"data/actions.js:{line}", f"Deed announcement {item_id}.", TOKEN_RE.findall(record["text"]))

    # Local represented interests are nested in typed policy declarations.
    assembly_path = DATA / "assembly_polities.js"
    for table, namespace in (("assemblyOpenings", "assemblyOpening"), ("assemblyCounties", "assemblyCounty")):
        for item_id, item_node in (node_object(find_assignment(assembly_path, "FBDATA", table)) or {}).items():
            item = node_object(item_node) or {}
            for branch, record, line in branch_records(item.get("name")):
                inv.add(f"{namespace}.{item_id}.name.{branch}", record,
                        f"data/assembly_polities.js:{line}", "Local polity display name.", ())
            for index, site_node in enumerate(node_array(item.get("settlements")) or []):
                site = node_object(site_node) or {}
                for branch, record, line in branch_records(site.get("name")):
                    inv.add(f"{namespace}.{item_id}.settlement.{index}.name.{branch}", record,
                            f"data/assembly_polities.js:{line}", "Local settlement display name.", ())
    constituency_sources = [(assembly_path, "constituencyProfiles")] + [
        (path, "bookmarkConstituencies" + bookmark_id + "Expansion")
        for path, bookmark_id in EXPANSION_BOOKMARK_FILES
    ]
    for profile_path, table in constituency_sources:
        rel = profile_path.relative_to(ROOT).as_posix()
        for profile_id, profile_node in (node_object(find_assignment(profile_path, "FBDATA", table)) or {}).items():
            profile = node_object(profile_node) or {}
            for member_node in node_array(profile.get("members")) or []:
                member = node_object(member_node) or {}
                member_id = node_string(member.get("id"))
                if not member_id:
                    continue
                for branch, record, line in branch_records(member.get("name")):
                    inv.add(f"constituencyMember.{profile_id}.{member_id}.name.{branch}", record,
                            f"{rel}:{line}", "Local represented interest.",
                            TOKEN_RE.findall(record["text"]))

    terrain_path = DATA / "bookmark_1066_inhabited.js"
    terrain_rel = terrain_path.relative_to(ROOT).as_posix()
    for profile_id, profile_node in (node_object(find_assignment(
            terrain_path, "FBDATA", "bookmarkConstituencies1066Terrain")) or {}).items():
        profile = node_object(profile_node) or {}
        for member_node in node_array(profile.get("members")) or []:
            member = node_object(member_node) or {}
            member_id = node_string(member.get("id"))
            for branch, record, line in branch_records(member.get("name")):
                inv.add(f"constituencyMember.{profile_id}.{member_id}.name.{branch}", record,
                        f"{terrain_rel}:{line}", "Local represented interest.", ())

    aristocratic_path = DATA / "aristocratic_courts.js"
    for profile_id, profile_node in (node_object(find_assignment(aristocratic_path, "FBDATA", "aristocraticProfiles")) or {}).items():
        profile = node_object(profile_node) or {}
        for branch, record, line in branch_records(profile.get("name")):
            inv.add(f"aristocraticProfile.{profile_id}.name.{branch}", record,
                    f"data/aristocratic_courts.js:{line}", "Royal court display name.", ())
        for member_node in node_array(profile.get("interests")) or []:
            member = node_object(member_node) or {}
            member_id = node_string(member.get("id"))
            if not member_id:
                continue
            for branch, record, line in branch_records(member.get("name")):
                inv.add(f"aristocraticInterest.{profile_id}.{member_id}.name.{branch}", record,
                        f"data/aristocratic_courts.js:{line}", "Hereditary interest display name.", ())

    civic_path = DATA / "civic_profiles.js"
    for profile_id, profile_node in (node_object(find_assignment(civic_path, "FBDATA", "civicConstituencies")) or {}).items():
        profile = node_object(profile_node) or {}
        for member_node in node_array(profile.get("members")) or []:
            member = node_object(member_node) or {}
            member_id = node_string(member.get("id"))
            for branch, record, line in branch_records(member.get("name")):
                inv.add(f"constituencyMember.{profile_id}.{member_id}.name.{branch}", record,
                        f"data/civic_profiles.js:{line}", "Represented civic interest.", ())
    for profile_id, profile_node in (node_object(find_assignment(civic_path, "FBDATA", "civicProfiles")) or {}).items():
        profile = node_object(profile_node) or {}
        for branch, record, line in branch_records(profile.get("name")):
            inv.add(f"civicProfile.{profile_id}.name.{branch}", record,
                    f"data/civic_profiles.js:{line}", "Civic constitution profile.", ())
        for office_node in node_array(profile.get("offices")) or []:
            office = node_object(office_node) or {}
            office_id = node_string(office.get("id"))
            for branch, record, line in branch_records(office.get("name")):
                inv.add(f"civicOffice.{profile_id}.{office_id}.name.{branch}", record,
                        f"data/civic_profiles.js:{line}", "Civic magistracy name.", ())

    for filename, table in [("ecclesiastical_profiles.js", "ecclesiasticalProfiles"),
                            ("government_rollout.js", "governmentEcclesiasticalProfiles")]:
        ecclesiastical_path = DATA / filename
        for profile_id, profile_node in (node_object(find_assignment(ecclesiastical_path, "FBDATA", table)) or {}).items():
            profile = node_object(profile_node) or {}
            for branch, record, line in branch_records(profile.get("name")):
                inv.add(f"ecclesiasticalProfile.{profile_id}.name.{branch}", record,
                        f"data/{filename}:{line}", "Ecclesiastical temporal constitution.", ())

    religious_activities_path = DATA / 'religious_activities.js'
    for table, namespace in [('religiousActivities', 'religiousActivity'),
                             ('religiousPatronage', 'religiousPatronage')]:
        for item_id, item_node in (node_object(find_assignment(religious_activities_path, 'FBDATA', table)) or {}).items():
            item = node_object(item_node) or {}
            for branch, record, line in branch_records(item.get('name')):
                inv.add(f'{namespace}.{item_id}.name.{branch}', record,
                        f'data/religious_activities.js:{line}', 'Religious activity or patronage.', ())
            for fund_id, fund_node in (node_object(item.get('funds')) or {}).items():
                for branch, record, line in branch_records((node_object(fund_node) or {}).get('name')):
                    inv.add(f'{namespace}.{item_id}.funds.{fund_id}.name.{branch}', record,
                            f'data/religious_activities.js:{line}', 'Restricted religious service.', ())

    religious_institutions_path = DATA / 'religious_institutions.js'
    for table, namespace in [('religiousAffiliations', 'religiousAffiliation'),
                             ('religiousInstitutionProfiles', 'religiousInstitutionProfile')]:
        for item_id, item_node in (node_object(find_assignment(religious_institutions_path, 'FBDATA', table)) or {}).items():
            item = node_object(item_node) or {}
            for branch, record, line in branch_records(item.get('name')):
                inv.add(f'{namespace}.{item_id}.name.{branch}', record,
                        f'data/religious_institutions.js:{line}', 'Religious affiliation or institution.', ())
            for role_id, role_node in (node_object(item.get('roles')) or {}).items():
                role = node_object(role_node) or {}
                for branch, record, line in branch_records(role.get('name')):
                    inv.add(f'{namespace}.{item_id}.roles.{role_id}.name.{branch}', record,
                            f'data/religious_institutions.js:{line}', 'Local religious role.', ())

    for data_name, namespace in STRUCTURED_DATA.items():
        if data_name in ("tech", "buildings", "items"):
            extract_catalogue_displays(inv, namespace)
            continue
        if data_name in ("techDomains", "techTraditions"):
            path = TECHNOLOGY_FILE
        elif data_name in ("marketGoods", "marketEndowmentTypes"):
            path = DATA / "markets.js"
        elif data_name in ("justiceSentences", "legalTraditions"):
            path = DATA / "intrigue.js"
        elif data_name in ("seasonKinds", "climateZones", "weatherKinds", "dayWeatherKinds"):
            path = DATA / "climate.js"
        elif data_name in ("productionGoods", "productionRecipes"):
            path = DATA / "production.js"
        elif data_name == "settlementKinds":
            path = DATA / "settlement_kinds.js"
        elif data_name == "siegeSupportProfiles":
            path = DATA / "siege_support.js"
        elif data_name == "maritimeWorkProfiles":
            path = DATA / "maritime_work.js"
        elif data_name == "siteResourceProfiles":
            path = DATA / "site_resources.js"
        elif data_name == "storyCampaigns":
            path = DATA / "story_campaigns.js"
        elif data_name == "storyFoundations":
            path = DATA / "story_campaigns_711.js"
        else:
            path = DATA / ("traits.js" if data_name in ("traits", "ailments") else
                           "modifiers.js" if data_name == "modifiers" else
                           "cultures.js" if data_name in ("cultureTraditions", "cultures", "religions") else
                           "units.js" if data_name == "unitClasses" else
                           "economy.js" if data_name in (
                               "careers", "positions", "schooling", "enterprises",
                               "householdStandards", "localCouncilMotions",
                               "feudalServiceCharters", "tenureArchetypes",
                               "tenureDuties", "tenureRights"
                           ) else
                           "travel.js" if data_name == "travelPurposes" else
                           "political_blocs.js" if data_name == "politicalBlocs" else
                           "policies.js" if data_name == "policies" else
                           "political_institutions.js" if data_name in (
                               "councilSeats", "privileges", "authorityOffices", "legitimacySources", "administrationProfiles"
                           ) else
                           "map_data.js")
        root = node_object(find_assignment(path, "FBDATA", data_name)) or {}
        rel = path.relative_to(ROOT).as_posix()
        entries = [(item_id, item_node, rel) for item_id, item_node in root.items()]
        supplemental = {"authorityOffices": "aristocraticOffices",
                        "administrationProfiles": "aristocraticAdministrationProfiles"}.get(data_name)
        if supplemental:
            supplemental_root = node_object(find_assignment(aristocratic_path, "FBDATA", supplemental)) or {}
            entries.extend((item_id, item_node, "data/aristocratic_courts.js")
                           for item_id, item_node in supplemental_root.items())
        if data_name == "authorityOffices":
            mandate_root = node_object(find_assignment(DATA / "office_mandates.js", "FBDATA",
                                                       "officeMandateOffices")) or {}
            entries.extend((item_id, item_node, "data/office_mandates.js")
                           for item_id, item_node in mandate_root.items())
        if data_name == "administrationProfiles":
            rollout_root = node_object(find_assignment(DATA / "government_rollout.js", "FBDATA",
                                                      "governmentAdministrationProfiles")) or {}
            entries.extend((item_id, item_node, "data/government_rollout.js")
                           for item_id, item_node in rollout_root.items())
        # Review-only declarations still need stable localization owners.
        # Read literal data without activating the candidate or running JS.
        candidate_catalogues = {
            "authorityOffices": [(DATA / "bookmark_1066_inhabited.js", "bookmarkOffices1066Terrain"),
                                 (DATA / "bookmark_451_governments.js", "bookmarkOffices451")],
            "cultures": [(DATA / "bookmark_1066_inhabited.js", "bookmarkCultures1066Terrain"),
                         (DATA / "bookmark_451_identities.js", "bookmarkCultures451"),
                         (DATA / "bookmark_711_identities.js", "bookmarkCultures711"),
                         (DATA / "bookmark_476_wider_identities.js", "bookmarkCultures476Wider"),
                         (DATA / "bookmark_568_identities.js", "bookmarkCultures568"),
                         (DATA / "bookmark_1204_terrain.js", "bookmarkCultures1204Terrain")],
            "religions": [(DATA / "bookmark_1066_inhabited.js", "bookmarkReligions1066Terrain"),
                          (DATA / "bookmark_451_identities.js", "bookmarkReligions451"),
                          (DATA / "bookmark_634_identities.js", "bookmarkReligions634"),
                          (DATA / "identities_1096.js", "bookmarkReligions1096"),
                          (DATA / "identities_1241.js", "bookmarkReligions1241"),
                          (DATA / "bookmark_711_identities.js", "bookmarkReligions711"),
                          (DATA / "bookmark_476_wider_identities.js", "bookmarkReligions476Wider")],
            "storyCampaigns": [(DATA / "campaigns_451.js", "storyCampaigns451"),
                               (DATA / "story_campaigns_711.js", "storyCampaigns711"),
                               (DATA / "bookmark_800_history.js", "storySettlements800")],
        }
        for candidate_path, catalogue in candidate_catalogues.get(data_name, ()):
            candidate_root = node_object(find_assignment(candidate_path, "FBDATA", catalogue)) or {}
            candidate_rel = candidate_path.relative_to(ROOT).as_posix()
            entries.extend((item_id, item_node, candidate_rel)
                           for item_id, item_node in candidate_root.items())
        if data_name == "cultures":
            for expansion_path, bookmark_id in EXPANSION_BOOKMARK_FILES:
                cultures = node_object(find_assignment(
                    expansion_path, "FBDATA", "bookmarkCultures" + bookmark_id + "Expansion"
                )) or {}
                rel = expansion_path.relative_to(ROOT).as_posix()
                entries.extend((item_id, item_node, rel) for item_id, item_node in cultures.items())
        if data_name == "storyCampaigns":
            for _, candidate_id in CANDIDATE_BOOKMARK_FILES:
                candidate_path = DATA / f"bookmark_{candidate_id}_history.js"
                if not candidate_path.exists():
                    continue
                candidates = node_object(find_assignment(
                    candidate_path, "FBDATA", "storyCampaigns" + candidate_id
                )) or {}
                candidate_rel = candidate_path.relative_to(ROOT).as_posix()
                entries.extend((item_id, item_node, candidate_rel)
                               for item_id, item_node in candidates.items())
        # Regional declarations spell some catalogue fields differently.
        regional_fields = {"cultures": ("cultures",),
                           "legalTraditions": ("legalTraditions",),
                           "storyCampaigns": ("campaigns", "storyCampaigns")}.get(data_name, ())
        for region_path, region in REGION_FILES if regional_fields else ():
            declaration = node_object(find_keyed_assignment(
                region_path, "FBDATA", "bookmarkRegions476", region
            )) or {}
            region_rel = region_path.relative_to(ROOT).as_posix()
            for regional_field in regional_fields:
                entries.extend((item_id, item_node, region_rel) for item_id, item_node in
                               (node_object(declaration.get(regional_field)) or {}).items())
        if data_name == "storyCampaigns":
            # Review bookmarks compose literal campaign tables before boot.
            # Read authoring data statically, including hidden candidates.
            for candidate_path in sorted(DATA.glob("bookmark_*_campaigns.js")):
                candidate_id = candidate_path.stem[len("bookmark_"):-len("_campaigns")]
                if not candidate_id.isdigit():
                    continue
                candidate = node_object(find_keyed_assignment(
                    candidate_path, "FBDATA", "bookmarkContent", candidate_id, "campaigns"
                )) or {}
                candidate_rel = candidate_path.relative_to(ROOT).as_posix()
                entries.extend((item_id, item_node, candidate_rel)
                               for item_id, item_node in candidate.items())
        for item_id, item_node, rel in entries:
            item = node_object(item_node) or {}
            fields = DATA_FIELDS + (("earned",) if data_name == "traits" else ())
            if data_name == "productionRecipes":
                fields += ("fallback",)
            if data_name == "religions":
                fields += ("adjective", "collective")
            for field in fields:
                for branch, record, line in branch_records(item.get(field)):
                    inv.add(
                        f"{namespace}.{item_id}.{field}.{branch}",
                        record,
                        f"{rel}:{line}",
                        f"{namespace} {item_id}, {field}, faith branch {branch}.",
                        TOKEN_RE.findall(record["text"]),
                    )
            if data_name == "storyFoundations":
                realm = node_object(item.get("realm")) or {}
                for branch, record, line in branch_records(realm.get("name")):
                    inv.add(f"{namespace}.{item_id}.realm.name.{branch}",
                            record, f"{rel}:{line}",
                            f"Foundation {item_id}, realm display name.",
                            TOKEN_RE.findall(record["text"]))
            if data_name in ("storyCampaigns", "storyFoundations"):
                for outcome, message_node in (node_object(item.get("news")) or {}).items():
                    message = node_object(message_node) or {}
                    key = node_string(message.get("key"))
                    for _, record, line in branch_records(message.get("text")):
                        if key:
                            inv.add(key, record, f"{rel}:{line}",
                                    f"{namespace} {item_id}, {outcome} durable news.",
                                    TOKEN_RE.findall(record["text"]))
            if data_name == "tenureArchetypes":
                explicit_fields = (
                    ("nameKey", "name"),
                    ("summaryKey", "desc"),
                    ("workLabelKey", "workLabel"),
                    ("workDescriptionKey", "workDescription"),
                )
                for key_field, source_field in explicit_fields:
                    key_node = item.get(key_field)
                    source_node = item.get(source_field)
                    if (key_node is None or key_node.kind != "string" or
                            source_node is None or source_node.kind != "string"):
                        continue
                    record = {"text": source_node.value}
                    inv.add(
                        key_node.value,
                        record,
                        f"{rel}:{source_node.line}",
                        f"{namespace} {item_id}, explicit {source_field} key.",
                        TOKEN_RE.findall(record["text"]),
                    )
            if data_name == "religions":
                properties = node_object(item.get("properties")) or {}
                head = (node_object(properties.get("head")) or
                        node_object(item.get("head")) or {})
                for branch, record, line in branch_records(head.get("title")):
                    inv.add(
                        f"{namespace}.{item_id}.head.title.{branch}",
                        record,
                        f"{rel}:{line}",
                        f"{namespace} {item_id}, central religious office title, faith branch {branch}.",
                        TOKEN_RE.findall(record["text"]),
                    )
                for collection_name in ("words", "roles"):
                    collection = node_object(properties.get(collection_name)) or {}
                    for field, value in collection.items():
                        for branch, record, line in branch_records(value):
                            inv.add(
                                f"{namespace}.{item_id}.{collection_name}.{field}.{branch}",
                                record,
                                f"{rel}:{line}",
                                f"{namespace} {item_id}, {collection_name} {field}.",
                                TOKEN_RE.findall(record["text"]),
                            )
                great_holy_war = node_object(head.get("greatHolyWar")) or {}
                for branch, record, line in branch_records(great_holy_war.get("name")):
                    inv.add(
                        f"{namespace}.{item_id}.head.greatHolyWar.name.{branch}",
                        record,
                        f"{rel}:{line}",
                        f"{namespace} {item_id}, great holy war name, faith branch {branch}.",
                        TOKEN_RE.findall(record["text"]),
                    )
            if data_name == "careers":
                ranks = node_object(item.get("ranks")) or {}
                for rank_id, rank_node in ranks.items():
                    for branch, record, line in branch_records(rank_node):
                        inv.add(
                            f"{namespace}.{item_id}.ranks.{rank_id}.{branch}",
                            record,
                            f"{rel}:{line}",
                            f"{namespace} {item_id}, rank {rank_id}, faith branch {branch}.",
                            TOKEN_RE.findall(record["text"]),
                        )
                license_node = node_object(item.get("license")) or {}
                for branch, record, line in branch_records(license_node.get("name")):
                    inv.add(
                        f"{namespace}.{item_id}.license.name.{branch}",
                        record,
                        f"{rel}:{line}",
                        f"{namespace} {item_id}, license name, faith branch {branch}.",
                        TOKEN_RE.findall(record["text"]),
                    )
                specializations = node_object(item.get("specializations")) or {}
                for specialization_id, specialization_node in specializations.items():
                    specialization = node_object(specialization_node) or {}
                    for branch, record, line in branch_records(specialization.get("name")):
                        inv.add(
                            f"{namespace}.{item_id}.specializations."
                            f"{specialization_id}.name.{branch}",
                            record,
                            f"{rel}:{line}",
                            f"{namespace} {item_id}, specialization "
                            f"{specialization_id}, faith branch {branch}.",
                            TOKEN_RE.findall(record["text"]),
                        )
            if data_name == "householdStandards":
                levels = node_array(item.get("levels")) or []
                for level_index, level_node in enumerate(levels):
                    level = node_object(level_node) or {}
                    for field in DATA_FIELDS:
                        for branch, record, line in branch_records(level.get(field)):
                            inv.add(
                                f"{namespace}.{item_id}.levels.{level_index}.{field}.{branch}",
                                record,
                                f"{rel}:{line}",
                                f"{namespace} {item_id}, level {level_index + 1}, "
                                f"{field}, faith branch {branch}.",
                                TOKEN_RE.findall(record["text"]),
                            )
            if data_name == "enterprises":
                upgrades = node_array(item.get("upgrades")) or []
                for upgrade_index, upgrade_node in enumerate(upgrades):
                    upgrade = node_object(upgrade_node) or {}
                    for field in DATA_FIELDS:
                        for branch, record, line in branch_records(upgrade.get(field)):
                            inv.add(
                                f"{namespace}.{item_id}.upgrades.{upgrade_index}."
                                f"{field}.{branch}",
                                record,
                                f"{rel}:{line}",
                                f"{namespace} {item_id}, upgrade {upgrade_index + 1}, "
                                f"{field}, faith branch {branch}.",
                                TOKEN_RE.findall(record["text"]),
                            )
            if data_name == "policies":
                levels = node_array(item.get("levels")) or []
                for level_index, level_node in enumerate(levels):
                    level = node_object(level_node) or {}
                    for field in DATA_FIELDS:
                        for branch, record, line in branch_records(level.get(field)):
                            inv.add(
                                f"{namespace}.{item_id}.levels.{level_index}.{field}.{branch}",
                                record,
                                f"{rel}:{line}",
                                f"{namespace} {item_id}, level {level_index + 1}, "
                                f"{field}, faith branch {branch}.",
                                TOKEN_RE.findall(record["text"]),
                            )

    # The Papacy definition is one atomic mod value rather than an id-keyed
    # FBDATA table. Its display-bearing sub-tables still receive stable,
    # owner-aware keys so runtime mods and stale translations fall back safely.
    papacy_path = DATA / "papacy.js"
    papacy = node_object(find_assignment(papacy_path, "FBDATA", "papacy")) or {}
    papacy_rel = papacy_path.relative_to(ROOT).as_posix()

    def add_papacy_rows(
        rows_node: Node | None,
        namespace: str,
        fields: tuple[str, ...] = ("name",),
    ) -> None:
        for row_node in node_array(rows_node) or []:
            row = node_object(row_node) or {}
            row_id = node_string(row.get("id"))
            if not row_id:
                continue
            for field in fields:
                for branch, record, line in branch_records(row.get(field)):
                    inv.add(
                        f"{namespace}.{row_id}.{field}.{branch}",
                        record,
                        f"{papacy_rel}:{line}",
                        f"{namespace} {row_id}, {field}, faith branch {branch}.",
                        TOKEN_RE.findall(record["text"]),
                    )

    authority = node_object(papacy.get("authority")) or {}
    add_papacy_rows(
        authority.get("bands"),
        "papalAuthorityBand",
    )
    add_papacy_rows(papacy.get("elections"), "papalElectionLaw")
    add_papacy_rows(papacy.get("cardinalOrders"), "papalCardinalOrder")
    add_papacy_rows(papacy.get("blocs"), "papalCardinalBloc")
    add_papacy_rows(
        papacy.get("tactics"),
        "papalElectionTactic",
        ("name", "desc"),
    )
    investiture = node_object(papacy.get("investiture")) or {}
    policies = node_object(investiture.get("policies")) or {}
    for policy_id, policy_node in policies.items():
        policy = node_object(policy_node) or {}
        for field in ("name", "desc"):
            for branch, record, line in branch_records(policy.get(field)):
                inv.add(
                    f"papalInvestiturePolicy.{policy_id}.{field}.{branch}",
                    record,
                    f"{papacy_rel}:{line}",
                    f"papalInvestiturePolicy {policy_id}, {field}, "
                    f"faith branch {branch}.",
                    TOKEN_RE.findall(record["text"]),
                )

    # World names are display data, but ruler profiles are proper names. The
    # compact county rows and realm(...) bookmark helper calls need a narrow
    # static extractor so historical ruler names never enter the catalogs.
    counties_text = (DATA / "counties.js").read_text(encoding="utf-8")
    for match in re.finditer(
        r"\['([^']+)','([^']*)',-?[\d.]+,-?[\d.]+,(?:'d_[^']+'|null)",
        counties_text,
    ):
        province_id, name = match.group(1), match.group(2)
        line = counties_text.count("\n", 0, match.start()) + 1
        inv.add(
            f"province.{province_id}.name.default",
            {"text": name},
            f"data/counties.js:{line}",
            f"Province {province_id}, display name.",
            (),
        )

    realms_867 = node_array(
        find_assignment(DATA / "map_data.js", "FBDATA", "realms")
    ) or []
    for index, realm_node in enumerate(realms_867):
        realm = node_object(realm_node) or {}
        realm_id = node_string(realm.get("id")) or str(index)
        for branch, record, line in branch_records(realm.get("name")):
            inv.add(
                f"realm.867.{realm_id}.name.{branch}",
                record,
                f"data/map_data.js:{line}",
                f"867 realm {realm_id}, display name.",
                (),
            )

    bookmark_text = BOOKMARK_FILE.read_text(encoding="utf-8")
    for match in re.finditer(
        r"realm\('([^']+)','([^']*)','[^']*','[^']*',",
        bookmark_text,
    ):
        realm_id, name = match.group(1), match.group(2)
        line = bookmark_text.count("\n", 0, match.start()) + 1
        inv.add(
            f"realm.1066.{realm_id}.name.default",
            {"text": name},
            f"data/bookmarks.js:{line}",
            f"1066 realm {realm_id}, display name.",
            (),
        )
    for match in re.finditer(
        r"var bookmark\w+\s*=\s*\{.*?id:'([^']+)'.*?"
        r"name:'([^']*)'.*?desc:'([^']*)'",
        bookmark_text,
        flags=re.S,
    ):
        bookmark_id, name, desc = match.group(1), match.group(2), match.group(3)
        line = bookmark_text.count("\n", 0, match.start()) + 1
        for field, value in (("name", name), ("desc", desc)):
            inv.add(
                f"bookmark.{bookmark_id}.{field}.default",
                {"text": value},
                f"data/bookmarks.js:{line}",
                f"Start bookmark {bookmark_id}, {field}.",
                (),
            )

    # Expanded 1066 labels have independent literal owners. Compilation copies
    # the district name into its one authored site; no game code is evaluated.
    terrain_path = DATA / "bookmark_1066_inhabited.js"
    terrain_rel = terrain_path.relative_to(ROOT).as_posix()
    for table, kind in (("bookmarkDistricts1066Terrain", "province"),
                        ("bookmarkRealms1066Terrain", "realm")):
        for item_node in node_array(find_assignment(terrain_path, "FBDATA", table)) or []:
            item = node_object(item_node) or {}
            item_id = node_string(item.get("id"))
            for branch, record, line in branch_records(item.get("name")):
                inv.add(f"{kind}.1066.{item_id}.name.{branch}", record,
                        f"{terrain_rel}:{line}", "1066 district display name.", ())
                if kind == "province":
                    site_id = item_id + "_inhabited_1066"
                    inv.add(f"settlement.1066.{site_id}.name.{branch}", record,
                            f"{terrain_rel}:{line}", "1066 authored district site.", ())

    # The 476 bookmark composes regional literal declarations. Extract their
    # labels without evaluating game code; ruler profiles are proper names.
    period_path = DATA / "bookmark_476.js"
    period_rel = period_path.relative_to(ROOT).as_posix()
    period_bookmark = node_object(
        find_keyed_assignment(period_path, "FBDATA", "bookmarks", "476")
    ) or {}
    for field in ("name", "desc"):
        for branch, record, line in branch_records(period_bookmark.get(field)):
            inv.add(
                f"bookmark.476.{field}.{branch}", record,
                f"{period_rel}:{line}", f"Start bookmark 476, {field}.", ()
            )
    # The 476 bookmark composes all five regional declarations, so every
    # regional display label is owned by bookmark 476.
    regional_bookmarks = [(path, region, "476") for path, region in REGION_FILES]
    for region_path, region, bookmark_id in regional_bookmarks:
        region_rel = region_path.relative_to(ROOT).as_posix()
        declaration = node_object(find_keyed_assignment(
            region_path, "FBDATA", "bookmarkRegions476", region
        )) or {}
        # County-local dated labels override the geography's names. Register
        # their exact-source aliases as well as their stable structured keys.
        for province_node in node_array(declaration.get("provinces")) or []:
            province = node_object(province_node) or {}
            province_id = node_string(province.get("id"))
            if not province_id:
                continue
            for branch, record, line in branch_records(province.get("name")):
                inv.add(
                    f"province.{bookmark_id}.{province_id}.name.{branch}", record,
                    f"{region_rel}:{line}", f"{bookmark_id} county {province_id}, display name.", ()
                )
            for index, entry_node in enumerate(node_array(province.get("names")) or []):
                entry = node_object(entry_node) or {}
                for branch, record, line in branch_records(entry.get("name")):
                    inv.add(f"province.{bookmark_id}.{province_id}.name.dated.{index}.{branch}", record,
                            f"{region_rel}:{line}", f"{bookmark_id} province {province_id}, dated name.", ())
        layouts = {**(node_object(declaration.get("layouts")) or {}),
                   **(node_object(declaration.get("settlementLayouts")) or {})}
        for province_id, layout_node in layouts.items():
            for index, entry_node in enumerate(node_array(layout_node) or []):
                entry = node_object(entry_node) or {}
                site_id = node_string(entry.get("site")) or str(index)
                for branch, record, line in branch_records(entry.get("name")):
                    inv.add(
                        f"settlement.{bookmark_id}.{site_id}.name.{branch}", record,
                        f"{region_rel}:{line}",
                        f"{bookmark_id} county {province_id}, site {site_id}, display name.", ()
                    )
        for realm_node in node_array(declaration.get("realms")) or []:
            realm = node_object(realm_node) or {}
            realm_id = node_string(realm.get("id"))
            if not realm_id:
                continue
            for branch, record, line in branch_records(realm.get("name")):
                inv.add(
                    f"realm.{bookmark_id}.{realm_id}.name.{branch}", record,
                    f"{region_rel}:{line}",
                    f"{bookmark_id} realm {realm_id}, display name.", ()
                )
        for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"),
                            ("empires", "empire")):
            for title_id, title_node in (node_object(declaration.get(table)) or {}).items():
                title = node_object(title_node) or {}
                for branch, record, line in branch_records(title.get("name")):
                    inv.add(
                        f"{kind}.{title_id}.name.{branch}", record,
                        f"{region_rel}:{line}",
                        f"{bookmark_id} administrative {kind} {title_id}, display name.", ()
                    )
    for candidate_path, bookmark_id, owner in (
        [(path, bid, "bookmarkCandidates") for path, bid in CANDIDATE_FILES]
        + [(DATA / "bookmark_711_terrain.js", "711", "bookmarkTerrain")]
    ):
        candidate_rel = candidate_path.relative_to(ROOT).as_posix()
        # A retained county can have different prose in the expanded world.
        # Separate owners preserve both exact-source aliases without collisions.
        display_scope = bookmark_id if owner == "bookmarkCandidates" else bookmark_id + ".terrain_v2"
        candidate = node_object(find_keyed_assignment(
            candidate_path, "FBDATA", owner, bookmark_id
        )) or {}
        for field in ("name", "desc"):
            for branch, record, line in branch_records(candidate.get(field)):
                inv.add(f"bookmark.{display_scope}.{field}.{branch}", record,
                        f"{candidate_rel}:{line}", f"Start bookmark {bookmark_id}, {field}.", ())
        for province_node in node_array(candidate.get("provinces")) or []:
            province = node_object(province_node) or {}
            province_id = node_string(province.get("id"))
            for branch, record, line in branch_records(province.get("name")):
                inv.add(f"province.{display_scope}.{province_id}.name.{branch}", record,
                        f"{candidate_rel}:{line}", f"{bookmark_id} county {province_id}, display name.", ())
            for entry_node in node_array(province.get("settlements")) or []:
                entry = node_object(entry_node) or {}
                site_id = node_string(entry.get("site"))
                for branch, record, line in branch_records(entry.get("name")):
                    inv.add(f"settlement.{display_scope}.{site_id}.name.{branch}", record,
                            f"{candidate_rel}:{line}", f"{bookmark_id} site {site_id}, display name.", ())
        for realm_node in node_array(candidate.get("realms")) or []:
            realm = node_object(realm_node) or {}
            realm_id = node_string(realm.get("id"))
            for branch, record, line in branch_records(realm.get("name")):
                inv.add(f"realm.{display_scope}.{realm_id}.name.{branch}", record,
                        f"{candidate_rel}:{line}", f"{bookmark_id} realm {realm_id}, display name.", ())
        for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"), ("empires", "empire")):
            for title_id, title_node in (node_object(candidate.get(table)) or {}).items():
                title = node_object(title_node) or {}
                for branch, record, line in branch_records(title.get("name")):
                    inv.add(f"{kind}.{title_id}.name.{branch}", record,
                            f"{candidate_rel}:{line}", f"{bookmark_id} {kind} {title_id}, display name.", ())

    # Dated expansion literals are composed into whole-field world revisions.
    # Read their authored tables without executing the composer.
    expansion_path = DATA / "bookmark_800_expansion.js"
    expansion_rel = expansion_path.relative_to(ROOT).as_posix()
    for variable, kind in (("additions", "province"), ("realms", "realm")):
        for item_node in node_array(find_local_assignment(expansion_path, variable)) or []:
            item = node_object(item_node) or {}
            item_id = node_string(item.get("id"))
            if not item_id:
                continue
            for branch, record, line in branch_records(item.get("name")):
                inv.add(f"{kind}.800.{item_id}.name.{branch}", record,
                        f"{expansion_rel}:{line}", f"800 {kind} {item_id}, display name.", ())
    for province_id, site_node in (node_object(find_local_assignment(expansion_path, "sites")) or {}).items():
        site = node_object(site_node) or {}
        for branch, record, line in branch_records(site.get("name")):
            inv.add(f"settlement.800.{province_id}_800.name.{branch}", record,
                    f"{expansion_rel}:{line}", f"800 site {province_id}, display name.", ())

    # Literal dated candidates include registered hidden review worlds.
    # Extract display fields without evaluating game code,
    # descending into ruler profiles or colliding with existing title labels.
    for candidate_path, candidate_id in CANDIDATE_BOOKMARK_FILES:
        candidate_rel = candidate_path.relative_to(ROOT).as_posix()
        candidate = node_object(find_keyed_assignment(
            candidate_path, "FBDATA", "bookmarkCandidates", candidate_id
        )) or {}
        layout = node_object(find_keyed_assignment(
            candidate_path, "FBDATA", "settlementLayouts", candidate_id
        )) or {}
        for field in ("name", "desc"):
            for branch, record, line in branch_records(candidate.get(field)):
                inv.add(f"bookmark.{candidate_id}.{field}.{branch}", record,
                        f"{candidate_rel}:{line}",
                        f"Review bookmark {candidate_id}, {field}.", ())
        for table, kind in (("provinces", "province"), ("realms", "realm")):
            for item_node in node_array(candidate.get(table)) or []:
                item = node_object(item_node) or {}
                item_id = node_string(item.get("id"))
                if not item_id:
                    continue
                for branch, record, line in branch_records(item.get("name")):
                    inv.add(f"{kind}.{candidate_id}.{item_id}.name.{branch}", record,
                            f"{candidate_rel}:{line}",
                            f"Review {candidate_id} {kind} {item_id}, display name.", ())
                if table == "provinces":
                    sites = node_array(item.get("settlements"))
                    if sites is None:
                        sites = node_array(layout.get(item_id))
                    for site_node in sites or []:
                        site = node_object(site_node) or {}
                        site_id = node_string(site.get("site"))
                        if not site_id:
                            continue
                        for branch, record, line in branch_records(site.get("name")):
                            inv.add(f"settlement.{candidate_id}.{site_id}.name.{branch}",
                                    record, f"{candidate_rel}:{line}",
                                    f"Review {candidate_id} site {site_id}, display name.", ())
        for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"),
                            ("empires", "empire")):
            for item_id, item_node in (node_object(candidate.get(table)) or {}).items():
                item = node_object(item_node) or {}
                for branch, record, line in branch_records(item.get("name")):
                    inv.add(f"{kind}.{candidate_id}.{item_id}.name.{branch}", record,
                            f"{candidate_rel}:{line}",
                            f"Review {candidate_id} {kind} {item_id}, display name.", ())
        # Candidates that compose from a literal bookmarkContent table keep
        # their realm and county override labels there.
        content = node_object(find_keyed_assignment(
            candidate_path, "FBDATA", "bookmarkContent", candidate_id
        )) or {}
        for realm_node in node_array(content.get("realms")) or []:
            realm = node_object(realm_node) or {}
            realm_id = node_string(realm.get("id"))
            if not realm_id:
                continue
            for branch, record, line in branch_records(realm.get("name")):
                inv.add(f"realm.{candidate_id}.{realm_id}.name.{branch}", record,
                        f"{candidate_rel}:{line}",
                        f"Review {candidate_id} realm {realm_id}, display name.", ())
        for province_id, province_node in (node_object(content.get("countyOverrides")) or {}).items():
            province = node_object(province_node) or {}
            for branch, record, line in branch_records(province.get("name")):
                inv.add(f"province.{candidate_id}.{province_id}.name.{branch}", record,
                        f"{candidate_rel}:{line}",
                        f"Review {candidate_id} county {province_id}, display name.", ())
    # A composed candidate declares period names of copied titles separately.
    composed_path = DATA / "bookmark_1204.js"
    composed_rel = composed_path.relative_to(ROOT).as_posix()
    composed = node_object(find_keyed_assignment(composed_path, "FBDATA", "bookmarkContent", "1204")) or {}
    for item_id, name_node in (node_object(composed.get("kingdomNames")) or {}).items():
        for branch, record, line in branch_records(name_node):
            inv.add(f"kingdom.1204.{item_id}.name.{branch}", record,
                    f"{composed_rel}:{line}", f"Review 1204 kingdom {item_id}, period name.", ())
    # A retained world and its expansion can name the same county differently.
    # Keep revision owners separate; exact-source aliases serve live map labels.
    expansion_path = DATA / "bookmark_493_world.js"
    expansion_rel = expansion_path.relative_to(ROOT).as_posix()
    expansion = node_object(find_assignment(expansion_path, "FBDATA", "bookmarkExpansion493")) or {}
    for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"), ("empires", "empire")):
        for item_id, item_node in (node_object(expansion.get(table)) or {}).items():
            item = node_object(item_node) or {}
            for branch, record, line in branch_records(item.get("name")):
                inv.add(f"{kind}.493.world_v2.{item_id}.name.{branch}", record,
                        f"{expansion_rel}:{line}", "Expanded 493 geographic title label.", ())
    for table, kind in (("provinces", "province"), ("realms", "realm")):
        for item_node in node_array(expansion.get(table)) or []:
            item = node_object(item_node) or {}
            item_id = node_string(item.get("id"))
            for branch, record, line in branch_records(item.get("name")):
                inv.add(f"{kind}.493.world_v2.{item_id}.name.{branch}", record,
                        f"{expansion_rel}:{line}", "Expanded 493 display name.", ())
    for entries in (node_object(expansion.get("settlementLayouts")) or {}).values():
        for item_node in node_array(entries) or []:
            item = node_object(item_node) or {}
            site_id = node_string(item.get("site"))
            for branch, record, line in branch_records(item.get("name")):
                inv.add(f"settlement.493.world_v2.{site_id}.name.{branch}", record,
                        f"{expansion_rel}:{line}", "Expanded 493 settlement label.", ())
    for table, profile_id, namespace in (
        ("administrationProfiles", "sasanian_provinces_493", "administrationProfile"),
        ("aristocraticProfiles", "sasanian_493", "aristocraticProfile"),
    ):
        profile = node_object(find_keyed_assignment(expansion_path, "FBDATA", table, profile_id)) or {}
        for branch, record, line in branch_records(profile.get("name")):
            inv.add(f"{namespace}.{profile_id}.name.{branch}", record,
                    f"{expansion_rel}:{line}", "Dated court policy name.", ())
        for interest_node in node_array(profile.get("interests")) or []:
            interest = node_object(interest_node) or {}
            interest_id = node_string(interest.get("id"))
            for branch, record, line in branch_records(interest.get("name")):
                inv.add(f"aristocraticInterest.{profile_id}.{interest_id}.name.{branch}", record,
                        f"{expansion_rel}:{line}", "Dated provincial interest.", ())

    # Dated habitation declarations own their labels, independently of the
    # physical geography and the retained bookmark catalogue.
    for expansion_path, bookmark_id in EXPANSION_BOOKMARK_FILES:
        rel = expansion_path.relative_to(ROOT).as_posix()
        titles = node_object(find_assignment(
            expansion_path, "FBDATA", "bookmarkTitles" + bookmark_id + "Expansion"
        )) or {}
        for table, kind in (("duchies", "duchy"), ("kingdoms", "kingdom"), ("empires", "empire")):
            for item_id, item_node in (node_object(titles.get(table)) or {}).items():
                item = node_object(item_node) or {}
                for branch, record, line in branch_records(item.get("name")):
                    inv.add(f"{kind}.{bookmark_id}.inhabited_v2.{item_id}.name.{branch}", record,
                            f"{rel}:{line}", "Dated geographic title label.", ())
        districts = node_array(find_assignment(
            expansion_path, "FBDATA", "bookmarkDistricts" + bookmark_id
        )) or []
        for district_node in districts:
            district = node_object(district_node) or {}
            province_id = node_string(district.get("id"))
            if not province_id:
                continue
            for branch, record, line in branch_records(district.get("name")):
                inv.add(f"province.{bookmark_id}.{province_id}.name.{branch}", record,
                        f"{rel}:{line}", f"{bookmark_id} district display name.", ())
                inv.add(f"settlement.{bookmark_id}.{province_id}_inhabited_{bookmark_id}.name.{branch}", record,
                        f"{rel}:{line}", f"{bookmark_id} district settlement display name.", ())
        realms = node_array(find_assignment(
            expansion_path, "FBDATA", "bookmarkRealms" + bookmark_id + "Expansion"
        )) or []
        for realm_node in realms:
            realm = node_object(realm_node) or {}
            realm_id = node_string(realm.get("id"))
            if realm_id:
                for branch, record, line in branch_records(realm.get("name")):
                    inv.add(f"realm.{bookmark_id}.{realm_id}.name.{branch}", record,
                            f"{rel}:{line}", f"{bookmark_id} local realm display name.", ())
    # Dated county names of the geography bases replace a county's display
    # name for the years they cover, so each is a display label of its own.
    geography_path = DATA / "geographies.js"
    geography_rel = geography_path.relative_to(ROOT).as_posix()
    dated = node_object(find_local_assignment(geography_path, "PROVINCE_NAMES")) or {}
    for province_id, names_node in dated.items():
        for index, entry_node in enumerate(node_array(names_node) or []):
            entry = node_object(entry_node) or {}
            name_node = entry.get("name")
            name = node_string(name_node)
            if not name:
                continue
            inv.add(
                f"province.{province_id}.name.dated.{index}", {"text": name},
                f"{geography_rel}:{name_node.line}",
                f"Province {province_id}, period display name by year.", ()
            )
    # A county's names by ruling culture are county labels too. A main
    # settlement's own name stays a proper name, like every settlement name.
    # A region file, place_names_REGION.js, holds its counties in PLACES.
    place_path = DATA / "place_names.js"
    place_tables = [(place_path, find_assignment(place_path, "FBDATA", "placeNames"))]
    for region_path in sorted(DATA.glob("place_names_*.js")):
        place_tables.append((region_path, find_local_assignment(region_path, "PLACES")))
    for table_path, table_node in place_tables:
        place_rel = table_path.relative_to(ROOT).as_posix()
        for province_id, place_node in (node_object(table_node) or {}).items():
            place = node_object(place_node) or {}
            for entry_node in node_array(place.get("names")) or []:
                entry = node_object(entry_node) or {}
                name_node = entry.get("name")
                name = node_string(name_node)
                entry_id = node_string(entry.get("id"))
                if not name or not entry_id:
                    continue
                inv.add(
                    f"province.{province_id}.name.place.{entry_id}", {"text": name},
                    f"{place_rel}:{name_node.line}",
                    f"Province {province_id}, display name under its {entry_id} rulers.", ()
                )

    currency = node_object(
        find_assignment(DATA / "map_data.js", "FBDATA", "currency")
    ) or {}
    currency_id = node_string(currency.get("id")) or "default"
    for field in ("label",):
        for branch, record, line in branch_records(currency.get(field)):
            inv.add(
                f"currency.{currency_id}.{field}.{branch}",
                record,
                f"data/map_data.js:{line}",
                f"Built-in currency {currency_id}, {field}.",
                TOKEN_RE.findall(record["text"]),
            )
    for index, unit_node in enumerate(node_array(currency.get("units")) or []):
        unit = node_object(unit_node) or {}
        unit_id = node_string(unit.get("id")) or str(index)
        for field in ("singular", "plural"):
            for branch, record, line in branch_records(unit.get(field)):
                inv.add(
                    f"currency.{currency_id}.units.{unit_id}.{field}.{branch}",
                    record,
                    f"data/map_data.js:{line}",
                    f"Built-in currency {currency_id}, unit {unit_id}, {field}.",
                    TOKEN_RE.findall(record["text"]),
                )

    # Period presentation keeps currency text in source data too. Register
    # literal era/geography labels and unit names for the normal exact-source
    # FB.L lookup; icons, symbols and numeric conversions stay untouched.
    for table, filename in (("eras", "eras.js"), ("geographies", "geographies.js")):
        source = DATA / filename
        owners = node_object(find_assignment(source, "FBDATA", table)) or {}
        for owner_id, owner_node in owners.items():
            definition = node_object(owner_node) or {}
            period_currency = node_object(definition.get("currency")) or {}
            prefix = f"currency.{table}.{owner_id}"
            for branch, record, line in branch_records(period_currency.get("label")):
                inv.add(
                    f"{prefix}.label.{branch}", record, f"data/{filename}:{line}",
                    f"{table} {owner_id}, currency label.", TOKEN_RE.findall(record["text"])
                )
            for index, unit_node in enumerate(node_array(period_currency.get("units")) or []):
                unit = node_object(unit_node) or {}
                unit_id = node_string(unit.get("id")) or str(index)
                for field in ("singular", "plural"):
                    for branch, record, line in branch_records(unit.get(field)):
                        inv.add(
                            f"{prefix}.units.{unit_id}.{field}.{branch}", record,
                            f"data/{filename}:{line}",
                            f"{table} {owner_id}, currency unit {unit_id}, {field}.",
                            TOKEN_RE.findall(record["text"])
                        )

    titles = node_object(find_assignment(DATA / "map_data.js", "FBDATA", "titles")) or {}
    for group, values_node in titles.items():
        for index, value in enumerate(node_array(values_node) or []):
            if value.kind == "string":
                inv.add(
                    f"title.{group}.{index}.default",
                    {"text": value.value},
                    f"data/map_data.js:{value.line}",
                    f"Standalone rank title, title set {group}, tier {index}.",
                    ("rank_title",),
                )

    scripted = node_array(find_assignment(DATA / "map_data.js", "FBDATA", "scripted")) or []
    for index, item_node in enumerate(scripted):
        item = node_object(item_node) or {}
        year_node = item.get("year")
        year = year_node.value if year_node and year_node.kind == "number" else index
        new_realm = node_object(item.get("newRealm")) or {}
        subject = node_string(new_realm.get("id")) or node_string(item.get("realm")) or "world"
        stable_subject = re.sub(r"[^A-Za-z0-9_-]", "_", str(subject))
        stable_year = re.sub(r"[^A-Za-z0-9_-]", "_", str(year))
        for branch, record, line in branch_records(item.get("news")):
            record = {"text": "📜 " + record["text"]}
            inv.add(
                f"news.world.scripted.{stable_year}.{stable_subject}",
                record,
                f"data/map_data.js:{line}",
                f"Scripted world-history chronicle item {year}/{subject}.",
                (),
            )

    scenario_sources = [(STARTS_FILE, "startScenarios"),
                        (DATA / "bookmark_451.js", "startScenarios451Scaffold")]
    scenario_sources.extend(
        (source, "startScenarios_" + source.stem.removeprefix("starts_"))
        for source in sorted(DATA.glob("starts_*.js"))
    )
    scenarios = []
    for source, table in scenario_sources:
        scenarios.extend((source, item) for item in
                         node_array(find_assignment(source, "FBDATA", table)) or [])
    for index, (source, item_node) in enumerate(scenarios):
        rel = source.relative_to(ROOT).as_posix()
        item = node_object(item_node) or {}
        item_id = node_string(item.get("id")) or str(index)
        for field in (
            "name", "diff", "desc", "intro", "intro_f",
            "intro_muslim", "intro_other"
        ):
            for branch, record, line in branch_records(item.get(field)):
                inv.add(
                    f"scenario.{item_id}.{field}.{branch}",
                    record,
                    f"{rel}:{line}",
                    f"New-game scenario {item_id}, {field}.",
                    TOKEN_RE.findall(record["text"]),
                )
        # A scenario's familyPresets map relabels the shapes it allows.
        scenario_presets = node_object(item.get("familyPresets")) or {}
        for preset_id, preset_node in scenario_presets.items():
            preset = node_object(preset_node) or {}
            for field in ("name", "diff", "desc"):
                for branch, record, line in branch_records(preset.get(field)):
                    inv.add(
                        f"scenario.{item_id}.familyPresets.{preset_id}.{field}.{branch}",
                        record,
                        f"{rel}:{line}",
                        f"New-game scenario {item_id}, family preset {preset_id}, {field}.",
                        TOKEN_RE.findall(record["text"]),
                    )

    family_presets = node_array(
        find_assignment(STARTS_FILE, "FBDATA", "familyPresets")
    ) or []
    for index, item_node in enumerate(family_presets):
        item = node_object(item_node) or {}
        item_id = node_string(item.get("id")) or str(index)
        for field in ("name", "diff", "desc"):
            for branch, record, line in branch_records(item.get(field)):
                inv.add(
                    f"familyPreset.{item_id}.{field}.{branch}",
                    record,
                    f"data/starts.js:{line}",
                    f"New-game family preset {item_id}, {field}.",
                    TOKEN_RE.findall(record["text"]),
                )

    religious_paths_file = DATA / "economy.js"
    religious_paths = node_object(
        find_assignment(religious_paths_file, "FBDATA", "religiousPaths")
    ) or {}
    for path_id, path_node in religious_paths.items():
        path_def = node_object(path_node) or {}
        for rank_index, rank_node in enumerate(node_array(path_def.get("ranks")) or []):
            rank = node_object(rank_node) or {}
            rank_id = node_string(rank.get("id")) or str(rank_index)
            for field in ("name", "name_f"):
                for branch, record, line in branch_records(rank.get(field)):
                    inv.add(
                        f"religiousPath.{path_id}.ranks.{rank_id}."
                        f"{field}.{branch}",
                        record,
                        f"data/economy.js:{line}",
                        f"Religious path {path_id}, rank {rank_id}, "
                        f"{field}, faith branch {branch}.",
                        TOKEN_RE.findall(record["text"]),
                    )

    for prop, namespace in (("focuses", "focus"), ("deeds", "action"),
                            ("deedSections", "deedSection"),
                            ("stallNudges", "stallNudge")):
        values = node_array(find_assignment(ACTIONS_FILE, "FBDATA", prop)) or []
        for index, item_node in enumerate(values):
            item = node_object(item_node) or {}
            item_id = node_string(item.get("id")) or str(index)
            fields = (("label", "subhead", "statusLine") if prop == "deedSections"
                      else ("text",) if prop == "stallNudges" else ("label", "desc"))
            for field in fields:
                for branch, record, line in branch_records(item.get(field)):
                    inv.add(
                        f"{namespace}.{item_id}.{field}.{branch}",
                        record,
                        f"data/actions.js:{line}",
                        f"{namespace} {item_id}, visible {field}.",
                        TOKEN_RE.findall(record["text"]),
                    )

    for path in sorted(JS.glob("*.js")):
        tokens = lex_js(path.read_text(encoding="utf-8"))
        rel = path.relative_to(ROOT).as_posix()
        for index in range(len(tokens) - 4):
            if not (
                tokens[index].value == "FB"
                and tokens[index + 1].value == "."
                and tokens[index + 2].value in ("T", "L", "TC")
                and tokens[index + 3].value == "("
            ):
                continue
            source_token: Token | None = None
            key: str | None = None
            method = tokens[index + 2].value
            if method in ("T", "L") and tokens[index + 4].kind == "string":
                source_token = tokens[index + 4]
                key = (
                    "ui:" + source_token.value
                    if method == "T"
                    else source_key(source_token.value)
                )
            elif (
                method == "TC"
                and index + 6 < len(tokens)
                and tokens[index + 4].kind == "string"
                and tokens[index + 5].value == ","
                and tokens[index + 6].kind == "string"
            ):
                source_token = tokens[index + 6]
                key = ui_context_key(tokens[index + 4].value, source_token.value)
            if source_token is not None and key is not None:
                inv.add(
                    key,
                    {"text": source_token.value},
                    f"{rel}:{source_token.line}",
                    "Explicit UI localization call.",
                    TOKEN_RE.findall(source_token.value),
                )
        for index in range(len(tokens) - 4):
            if not (
                tokens[index].value == "FB"
                and tokens[index + 1].value == "."
                and tokens[index + 2].value == "msg"
                and tokens[index + 3].value == "("
                and tokens[index + 4].kind == "string"
            ):
                continue
            key_token = tokens[index + 4]
            parser = Parser(tokens)
            parser.i = index + 5
            if parser.peek(","):
                parser.take()
            source_node = parser.parse_value()
            if source_node.kind == "string":
                record = {"text": source_node.value}
            elif source_node.kind == "object":
                def unwrap(node: Node) -> Any:
                    if node.kind in ("string", "number", "literal"):
                        return node.value
                    if node.kind == "object":
                        return {key: unwrap(value) for key, value in node.value.items()}
                    if node.kind == "array":
                        return [unwrap(value) for value in node.value]
                    return None

                record = unwrap(source_node)
            else:
                continue
            if not isinstance(record, dict) or not (
                isinstance(record.get("text"), str) or isinstance(record.get("forms"), dict)
            ):
                continue
            inv.add(
                key_token.value,
                record,
                f"{rel}:{key_token.line}",
                "Durable message descriptor; English source remains at its callsite.",
                tokens_of(record),
            )


def extract_literal_aliases(inv: Inventory) -> None:
    for path in SOURCE_FILES:
        rel = path.relative_to(ROOT).as_posix()
        if path.suffix == ".html":
            text = path.read_text(encoding="utf-8")
            display_text = strip_non_display_html(text)
            for match in re.finditer(
                r">\s*([^<>\r\n][^<>]*?)\s*<|(?:title|placeholder|aria-label)=\"([^\"]+)\"",
                display_text,
            ):
                value = next(group for group in match.groups() if group is not None)
                value = html.unescape(re.sub(r"\s+", " ", value).strip())
                if looks_translatable(value):
                    line = text.count("\n", 0, match.start()) + 1
                    inv.add(
                        source_key(value),
                        {"text": value},
                        f"{rel}:{line}",
                        "Static HTML text or accessibility attribute.",
                    )
            continue
        source_text = path.read_text(encoding="utf-8")
        # The release changelog is intentionally English-only. Find the first
        # gameplay declaration instead of relying on a brittle line number:
        # every new changelog entry moves the end of FB.CHANGELOG.
        gameplay_start = (
            source_text.find("const TELEMETRY_MILESTONES")
            if path.name == "main.js"
            else -1
        )
        for token in lex_js(source_text):
            if token.kind != "string":
                continue
            if gameplay_start >= 0 and token.pos < gameplay_start:
                continue
            for segment in html_segments(token.value):
                segment = re.sub(r"\s+", " ", segment).strip()
                if looks_translatable(segment):
                    inv.add(
                        source_key(segment),
                        {"text": segment},
                        f"{rel}:{token.line}",
                        "Exact English display-source candidate.",
                    )


def add_core_records(inv: Inventory) -> None:
    records: dict[str, dict[str, Any]] = {
        "fx.warstate.host": {"text": "Your host: ~{men} men at {condition}% condition"},
        "fx.warstate.mercenaries": {
            "forms": {
                "select": "plural",
                "param": "count",
                "cases": {
                    "one": "{count} mercenary company",
                    "other": "{count} mercenary companies",
                },
            }
        },
        "fx.warstate.in_field": {"text": "In the field at {place}"},
        "fx.warstate.not_mustered": {"text": "Not yet mustered"},
        "fx.warstate.enemy_host": {"text": "Their host: ~{men} men at {place}"},
        "fx.warstate.siege": {"text": "Siege of {place}: {progress}/3"},
        "fx.warstate.advance": {"text": "Enemy advance: {progress}/3"},
        "fx.param.this_land": {"text": "this land"},
        "fx.param.the_realm": {"text": "the realm"},
        "fx.param.the_town": {"text": "the town"},
        "fx.param.a_curiosity": {"text": "a curiosity"},
        "fx.param.the_enemy": {"text": "the enemy"},
        "fx.param.their_lands": {"text": "their lands"},
        "fx.param.your_liege": {"text": "your {term:liege}"},
        "fx.param.the_lord": {"text": "the lord"},
        "fx.param.the_county": {"text": "the county"},
        "fx.param.your_spouse": {"text": "your spouse"},
        "fx.param.a_stranger": {"text": "a stranger"},
        "fx.param.your_child": {"text": "your child"},
        "fx.param.your_late_spouse": {"text": "your late spouse"},
        "fx.param.someone": {"text": "someone"},
        "fx.param.holy.imam": {"text": "imam"},
        "fx.param.holy.godi": {"text": "godi"},
        "fx.param.holy.rabbi": {"text": "rabbi"},
        "fx.param.holy.priest": {"text": "priest"},
        "fx.param.god.allah": {"text": "Allah"},
        "fx.param.god.gods": {"text": "the gods"},
        "fx.param.god.lord": {"text": "the Lord"},
        "fx.param.god.god": {"text": "God"},
        "fx.param.temple.mosque": {"text": "mosque"},
        "fx.param.temple.grove": {"text": "shrine"},
        "fx.param.temple.synagogue": {"text": "synagogue"},
        "fx.param.temple.church": {"text": "church"},
    }
    for terrain in (
        "farmland", "forest", "hills", "mountains",
        "desert", "steppe", "marsh", "tundra",
    ):
        records[f"terrain.{terrain}.default"] = {"text": terrain}
    for settlement in ("village", "town", "city"):
        records[f"settlement.{settlement}.default"] = {"text": settlement.capitalize()}
    for rarity in ("common", "fine", "famed"):
        records[f"rarity.{rarity}.default"] = {"text": rarity}
    for key, record in records.items():
        inv.add(key, record, "js/events.js", "Structured war-status display message.", tokens_of(record))
    for word in (
        "friend", "lord",
        "hardier", "frailer", "higher", "lower",
        "more fertile", "less fertile",
        "slowest", "slow", "the default", "fast", "fastest",
    ):
        inv.add(
            f"word.ui.{re.sub(r'[^a-z0-9]+', '_', word).strip('_')}.default",
            {"text": word},
            "js/ui_misc.js",
            "UI vocabulary selected dynamically at runtime.",
        )


def lexicon_root() -> dict[str, Node]:
    return node_object(find_assignment(LEXICON_FILE, "FBDATA", "lexicons")) or {}


def lexicon_entries() -> list[tuple[str, dict[str, Node]]]:
    """(source, entry) for the base entry and every layer entry, where source
    is the catalog prefix the runtime uses: base, eras.late_antique, ..."""
    root = lexicon_root()
    out: list[tuple[str, dict[str, Node]]] = []
    base = node_object(root.get("base"))
    if base is not None:
        out.append(("base", base))
    for layer in LEXICON_LAYERS:
        for layer_id, entry_node in (node_object(root.get(layer)) or {}).items():
            entry = node_object(entry_node)
            if entry is not None:
                out.append((f"{layer}.{layer_id}", entry))
    return out


def base_terms() -> dict[str, set[str]]:
    """Base term id -> the forms a placeholder may name for it."""
    base = node_object(lexicon_root().get("base")) or {}
    terms: dict[str, set[str]] = {}
    for term_id, term_node in (node_object(base.get("terms")) or {}).items():
        term = node_object(term_node) or {}
        terms[term_id] = {"one", "other", "title"} & set(term) | {"title"}
    return terms


def extract_lexicons(inv: Inventory) -> None:
    rel = LEXICON_FILE.relative_to(ROOT).as_posix()
    entries = [(rel, source, entry) for source, entry in lexicon_entries()]
    staged_path = DATA / "bookmark_451_presentation.js"
    staged = node_object(find_assignment(staged_path, "FBDATA", "bookmarkLexicons451")) or {}
    for layer in LEXICON_LAYERS:
        for layer_id, entry_node in (node_object(staged.get(layer)) or {}).items():
            entry = node_object(entry_node)
            if entry is not None:
                entries.append((staged_path.relative_to(ROOT).as_posix(), f"{layer}.{layer_id}", entry))
    for realm_id, office_node in (node_object(lexicon_root().get("offices")) or {}).items():
        title = (node_object(office_node) or {}).get("title")
        if title is not None and title.kind == "string":
            inv.add(
                f"lexicon.offices.{realm_id}.title.default",
                {"text": title.value},
                f"{rel}:{title.line}",
                f"Title of the office that the ruler of {realm_id} holds.",
                ("rank_title",),
            )
    for rel, source, entry in entries:
        prefix = f"lexicon.{source}"
        for term_id, term_node in (node_object(entry.get("terms")) or {}).items():
            term = node_object(term_node) or {}
            sets = [("", term)]
            female = node_object(term.get("f"))
            if female is not None:
                sets.append((".f", female))
            for sex_part, forms in sets:
                for form in LEXICON_FORMS:
                    value = forms.get(form)
                    if value is None or value.kind != "string":
                        continue
                    label = {"one": "singular noun", "other": "plural noun",
                             "title": "capitalized standalone label"}[form]
                    inv.add(
                        f"{prefix}.terms.{term_id}{sex_part}.{form}.default",
                        {"text": value.value},
                        f"{rel}:{value.line}",
                        f"Lexicon term {term_id} ({source}{', female' if sex_part else ''}), "
                        f"{label}. Running text inserts it through {{term:{term_id}}}; "
                        "translate the bare word without articles.",
                        ("lexicon_term",),
                    )
        rank = node_object(entry.get("rank")) or {}
        for sex in ("m", "f"):
            for index, value in enumerate(node_array(rank.get(sex)) or []):
                if value.kind == "string":
                    inv.add(
                        f"{prefix}.rank.{sex}.{index}.default",
                        {"text": value.value},
                        f"{rel}:{value.line}",
                        f"Lexicon {source}, {sex} rank title, tier {index}.",
                        ("rank_title",),
                    )
        for era, titles_node in (node_object(entry.get("rulerTitles")) or {}).items():
            titles = node_object(titles_node) or {}
            for sex in ("m", "f"):
                for index, value in enumerate(node_array(titles.get(sex)) or []):
                    if value.kind == "string":
                        inv.add(
                            f"{prefix}.rulerTitles.{era}.{sex}.{index}.default",
                            {"text": value.value},
                            f"{rel}:{value.line}",
                            f"Lexicon {source}, {sex} title of a ruler of rank {index + 4} in {era}.",
                            ("rank_title",),
                        )
        labels = node_object(entry.get("labels")) or {}
        for kind, by_id_node in labels.items():
            for item_id, fields_node in (node_object(by_id_node) or {}).items():
                for field, value in (node_object(fields_node) or {}).items():
                    if value.kind != "string":
                        continue
                    inv.add(
                        f"{prefix}.labels.{kind}.{item_id}.{field}.default",
                        {"text": value.value},
                        f"{rel}:{value.line}",
                        f"Lexicon {source} relabel of {kind} {item_id}, {field}.",
                        TOKEN_RE.findall(value.value),
                    )


def extract_rise_paths(inv: Inventory) -> None:
    """Read the rank names of every literal rise path in data/rise_*.js."""
    seen: set[str] = set()
    for path in sorted(DATA.glob("rise_*.js")):
        rel = path.relative_to(ROOT).as_posix()
        for table, declaration in catalogue_literal_maps(path, "risePath"):
            for path_id, node in declaration.value.items():
                if path_id in seen:
                    raise ValueError(f"duplicate rise path {path_id} in {path.name}")
                seen.add(path_id)
                rank = node_object((node_object(node) or {}).get("rank")) or {}
                for sex in ("m", "f"):
                    names = node_array(rank.get(sex)) or []
                    if not names or any(name.kind != "string" for name in names):
                        raise ValueError(f"{path.name}: {table}.{path_id}.rank.{sex}"
                                         " must list literal names")
                    for index, name in enumerate(names):
                        inv.add(
                            f"risePath.{path_id}.rank.{sex}.{index}.default",
                            {"text": name.value},
                            f"{rel}:{name.line}",
                            f"Rise path {path_id}, {sex} rank title, tier {index}.",
                            ("rank_title",),
                        )


def term_placeholder_errors(entries: dict[str, dict[str, Any]]) -> list[str]:
    """Every {term:...} placeholder must name a base lexicon term and a form
    it has; a malformed one would render literally."""
    terms = base_terms()
    errors: list[str] = []

    def walk(key: str, value: Any) -> None:
        if isinstance(value, str):
            for match in TERM_LIKE_RE.finditer(value):
                found = TERM_RE.fullmatch(match.group(0))
                if not found:
                    errors.append(f"{key}: malformed term placeholder {match.group(0)}")
                elif found.group(1) not in terms:
                    errors.append(f"{key}: unknown lexicon term {found.group(1)}")
                elif found.group(2) and found.group(2) not in terms[found.group(1)]:
                    errors.append(
                        f"{key}: lexicon term {found.group(1)} has no {found.group(2)} form"
                    )
        elif isinstance(value, dict):
            for child_key, child in value.items():
                if child_key not in ("select", "param"):
                    walk(key, child)

    for key, record in entries.items():
        walk(key, record)
    return errors


def extract_story_courts(inv: Inventory) -> None:
    source = DATA / "story_courts_476.js"
    declarations = node_object(find_assignment(source, "FBDATA", "storyCourts476")) or {}
    rel = source.relative_to(ROOT).as_posix()
    for story_id, story_node in declarations.items():
        story = node_object(story_node) or {}
        for field, text_node in (node_object(story.get("text")) or {}).items():
            for _, record, line in branch_records(text_node):
                inv.add(f"story.{story_id}.text.{field}", record, f"{rel}:{line}",
                        f"Story {story_id} presentation.", TOKEN_RE.findall(record["text"]))
        for choice_id, choice_node in (node_object(story.get("choices")) or {}).items():
            choice = node_object(choice_node) or {}
            for field in ("label", "detail"):
                for _, record, line in branch_records(choice.get(field)):
                    inv.add(f"story.{story_id}.choice.{choice_id}.{field}", record,
                            f"{rel}:{line}", f"Story {story_id} choice {choice_id}.",
                            TOKEN_RE.findall(record["text"]))
        for stage_id, stage_node in (node_object(story.get("stages")) or {}).items():
            stage = node_object(stage_node) or {}
            for _, record, line in branch_records(stage.get("name")):
                inv.add(f"story.{story_id}.stage.{stage_id}.name", record, f"{rel}:{line}",
                        f"Story {story_id} stage.", TOKEN_RE.findall(record["text"]))
        for outcome, news_node in (node_object(story.get("news")) or {}).items():
            news = node_object(news_node) or {}
            key = node_string(news.get("key"))
            for _, record, line in branch_records(news.get("text")):
                if key:
                    inv.add(key, record, f"{rel}:{line}", f"Story {story_id} {outcome} news.",
                            TOKEN_RE.findall(record["text"]))


def story_table_sources(prefix: str):
    """Locate literal presentation tables without depending on story filenames."""
    for source in sorted(DATA.glob("story_*.js")):
        tables = re.findall(r"FBDATA\.([A-Za-z0-9_]+)\s*=", source.read_text(encoding="utf-8"))
        for table in sorted(set(tables)):
            if table.startswith(prefix):
                yield source, table


def extract_expedition_stories(inv: Inventory) -> None:
    """Extract inert expedition presentation without executing declarations."""
    for source, table in story_table_sources("storyExpeditions_"):
        declarations = node_object(find_assignment(source, "FBDATA", table)) or {}
        rel = source.relative_to(ROOT).as_posix()
        for story_id, story_node in declarations.items():
            story = node_object(story_node) or {}
            for field in ("title", "intro", "name", "desc"):
                for _, record, line in branch_records(story.get(field)):
                    inv.add(f"expeditionStory.{story_id}.{field}", record, f"{rel}:{line}",
                            "Expedition story presentation.", TOKEN_RE.findall(record["text"]))


def extract_household_stories(inv: Inventory) -> None:
    for source, table in story_table_sources("householdTracks_"):
        declarations = node_object(find_assignment(source, "FBDATA", table)) or {}
        rel = source.relative_to(ROOT).as_posix()
        for story_id, story_node in declarations.items():
            story = node_object(story_node) or {}
            def add(field: str, node: Node | None) -> None:
                for _, record, line in branch_records(node):
                    inv.add(f"householdStory.{story_id}.{field}", record, f"{rel}:{line}",
                            "Household story presentation.", TOKEN_RE.findall(record["text"]))
            for field in ("title", "intro"):
                add(field, story.get(field))
            for stage_id, stage_node in (node_object(story.get("stages")) or {}).items():
                stage = node_object(stage_node) or {}
                for field in ("name", "text"):
                    add(f"stage.{stage_id}.{field}", stage.get(field))
                for choice_node in node_array(stage.get("choices")) or []:
                    choice = node_object(choice_node) or {}
                    choice_id = node_string(choice.get("id"))
                    for field in ("label", "detail"):
                        add(f"stage.{stage_id}.choice.{choice_id}.{field}", choice.get(field))


def extract_household_observers(inv: Inventory) -> None:
    for source in sorted(DATA.glob("story_household_effects_*.js")):
        table = source.stem.replace("story_household_effects_", "householdEffects_")
        declarations = node_object(find_assignment(source, "FBDATA", table)) or {}
        rel = source.relative_to(ROOT).as_posix()
        for story_id, story_node in declarations.items():
            story = node_object(story_node) or {}
            def add(field: str, node: Node | None) -> None:
                for _, record, line in branch_records(node):
                    inv.add(f"householdObserver.{story_id}.{field}", record, f"{rel}:{line}",
                            "Local household notice.", TOKEN_RE.findall(record["text"]))
            for field in ("title", "intro"):
                add(field, story.get(field))
            for beat_node in node_array(story.get("beats")) or []:
                beat = node_object(beat_node) or {}
                beat_id = node_string(beat.get("id"))
                for field in ("name", "text"):
                    add(f"beat.{beat_id}.{field}", beat.get(field))
                for choice_node in node_array(beat.get("choices")) or []:
                    choice = node_object(choice_node) or {}
                    choice_id = node_string(choice.get("id"))
                    for field in ("label", "detail"):
                        add(f"beat.{beat_id}.choice.{choice_id}.{field}", choice.get(field))


def extract_household_refuges(inv: Inventory) -> None:
    for source, table in story_table_sources("householdRefuges_"):
        declarations = node_object(find_assignment(source, "FBDATA", table)) or {}
        rel = source.relative_to(ROOT).as_posix()
        for story_id, story_node in declarations.items():
            story = node_object(story_node) or {}
            for field in ("title", "intro"):
                for _, record, line in branch_records(story.get(field)):
                    inv.add(f"householdRefuge.{story_id}.{field}", record, f"{rel}:{line}",
                            "Temporary shelter presentation.", TOKEN_RE.findall(record["text"]))


def extract_local_threats(inv: Inventory) -> None:
    for source, table in story_table_sources("localThreats_"):
        declarations = node_object(find_assignment(source, "FBDATA", table)) or {}
        rel = source.relative_to(ROOT).as_posix()
        for story_id, story_node in declarations.items():
            story = node_object(story_node) or {}

            def add(field: str, node: Node | None) -> None:
                for _, record, line in branch_records(node):
                    inv.add(f"localThreat.{story_id}.{field}", record, f"{rel}:{line}",
                            "Local incident presentation.", TOKEN_RE.findall(record["text"]))

            for field in ("title", "intro"):
                add(field, story.get(field))
            for choice_node in node_array(story.get("choices")) or []:
                choice = node_object(choice_node) or {}
                choice_id = node_string(choice.get("id"))
                for field in ("label", "detail"):
                    add(f"choice.{choice_id}.{field}", choice.get(field))


def extract_ruler_agendas(inv: Inventory) -> None:
    sources = [(DATA / "story_ruler_agendas.js", "rulerAgendas")]
    sources.extend(story_table_sources("rulerAgendas_"))
    for source, table in sources:
        extract_ruler_agenda_source(inv, source, table)


def extract_ruler_agenda_source(inv: Inventory, source: Path, table: str) -> None:
    if not source.exists():
        return
    declarations = node_object(find_assignment(source, "FBDATA", table)) or {}
    rel = source.relative_to(ROOT).as_posix()
    for story_id, story_node in declarations.items():
        story = node_object(story_node) or {}

        def add(field: str, node: Node | None) -> None:
            for _, record, line in branch_records(node):
                inv.add(f"rulerAgenda.{story_id}.{field}", record, f"{rel}:{line}",
                        "Personal ruler agenda presentation.", TOKEN_RE.findall(record["text"]))

        for field in ("title", "intro"):
            add(field, story.get(field))
        for stage_node in node_array(story.get("stages")) or []:
            stage = node_object(stage_node) or {}
            stage_id = node_string(stage.get("id"))
            for field in ("name", "text"):
                add(f"stage.{stage_id}.{field}", stage.get(field))
            for choice_node in node_array(stage.get("choices")) or []:
                choice = node_object(choice_node) or {}
                choice_id = node_string(choice.get("id"))
                for field in ("label", "detail"):
                    add(f"stage.{stage_id}.choice.{choice_id}.{field}", choice.get(field))


def extract_opening_goals(inv: Inventory) -> None:
    sources = [(DATA / "start_ambitions.js", "openingProfiles")]
    sources.extend(story_table_sources("openingProfiles_"))
    for source, table in sources:
        extract_opening_goal_source(inv, source, table)


def extract_opening_goal_source(inv: Inventory, source: Path, table: str) -> None:
    if not source.exists():
        return
    declarations = node_object(find_assignment(source, "FBDATA", table)) or {}
    rel = source.relative_to(ROOT).as_posix()
    for story_id, story_node in declarations.items():
        story = node_object(story_node) or {}

        def add(field: str, node: Node | None) -> None:
            for _, record, line in branch_records(node):
                inv.add(f"openingProfile.{story_id}.{field}", record, f"{rel}:{line}",
                        "Optional opening goals and named people.", TOKEN_RE.findall(record["text"]))

        for field in ("title", "intro"):
            add(field, story.get(field))
        for goal_node in node_array(story.get("goals")) or []:
            goal = node_object(goal_node) or {}
            goal_id = node_string(goal.get("id"))
            for field in ("name", "text"):
                add(f"goal.{goal_id}.{field}", goal.get(field))
            criterion = node_object(goal.get("criterion")) or {}
            add(f"goal.{goal_id}.reason", criterion.get("reason"))
        for contact_node in node_array(story.get("contacts")) or []:
            contact = node_object(contact_node) or {}
            contact_id = node_string(contact.get("id"))
            for field in ("label", "text"):
                add(f"contact.{contact_id}.{field}", contact.get(field))


def extract_government_selections(inv: Inventory) -> None:
    source = DATA / "political_institutions.js"
    forms = node_object(find_assignment(source, "FBDATA", "governmentForms")) or {}
    rel = source.relative_to(ROOT).as_posix()
    entries = [(form_id, form_node, rel) for form_id, form_node in forms.items()]
    # Forms declared in their own data files carry transformation options too.
    for filename, form_id in (("assembly_polities.js", "assembly_polity"),
                              ("aristocratic_courts.js", "aristocratic_monarchy")):
        form_source = DATA / filename
        form_node = find_assignment(form_source, "governmentForms", form_id)
        if form_node is not None:
            entries.append((form_id, form_node, form_source.relative_to(ROOT).as_posix()))
    for form_id, form_node, rel in entries:
        form = node_object(form_node) or {}
        profile = node_object(form.get("selectionProfile")) or {}
        for group, rows in (("member", node_array(profile.get("members")) or []),
                            ("transformation", node_array(form.get("transformationOptions")) or [])):
            for row_node in rows:
                row = node_object(row_node) or {}
                row_id = node_string(row.get("id") or row.get("formId"))
                for _, record, line in branch_records(row.get("name")):
                    inv.add(f"governmentSelection.{form_id}.{group}.{row_id}.name.default",
                            record, f"{rel}:{line}", "Government selection presentation.",
                            TOKEN_RE.findall(record["text"]))
    for filename, table in (("bookmark_476_outer.js", "storyGovernmentSelections"),
                            ("bookmark_711.js", "storyGovernmentSelections711"),
                            ("bookmark_1204.js", "storyCivicSelections")):
        source = DATA / filename
        stories = node_object(find_assignment(source, "FBDATA", table)) or {}
        rel = source.relative_to(ROOT).as_posix()
        for story_id, story_node in stories.items():
            story = node_object(story_node) or {}
            for field in ("name", "desc"):
                for _, record, line in branch_records(story.get(field)):
                    inv.add(f"governmentContest.{story_id}.{field}.default", record,
                            f"{rel}:{line}", "Government contest presentation.", TOKEN_RE.findall(record["text"]))


def extract_mobile_presentations(inv: Inventory) -> None:
    source = DATA / "mobile_confederations.js"
    for table, namespace, fields in (
        ("mobileScenarioPresentation", "scenario", ("name", "desc", "intro")),
    ):
        records = node_object(find_assignment(source, "FBDATA", table)) or {}
        for item_id, node in records.items():
            item = node_object(node) or {}
            for field in fields:
                for branch, record, line in branch_records(item.get(field)):
                    inv.add(f"{namespace}.{item_id}.{field}.{branch}", record,
                            f"data/mobile_confederations.js:{line}", "Mobile opening presentation.",
                            TOKEN_RE.findall(record["text"]))


def build_inventory() -> Inventory:
    inv = Inventory()
    extract_structured(inv)
    extract_story_courts(inv)
    extract_household_stories(inv)
    extract_expedition_stories(inv)
    extract_household_observers(inv)
    extract_ruler_agendas(inv)
    extract_local_threats(inv)
    extract_household_refuges(inv)
    extract_opening_goals(inv)
    extract_government_selections(inv)
    extract_mobile_presentations(inv)
    extract_lexicons(inv)
    extract_rise_paths(inv)
    extract_literal_aliases(inv)
    add_core_records(inv)
    inv.finish_alias_meta()
    return inv


def js_string(value: str) -> str:
    return json.dumps(value, ensure_ascii=False).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def catalog_record_identity(
    source: dict[str, Any], target: dict[str, Any]
) -> str:
    """Deduplicate equal output without coupling keys that later diverge."""
    return fnv1a_utf16(stable_json({"source": source, "target": target}))


def render_catalog(
    code: str,
    name: str,
    entries: dict[str, dict[str, Any]],
    translations: dict[str, dict[str, Any]] | None = None,
) -> str:
    translated = translations or entries
    records: dict[str, dict[str, Any]] = {}
    record_inputs: dict[str, str] = {}
    key_to_record: dict[str, str] = {}
    for key, source in entries.items():
        target = dict(translated[key])
        record_id = catalog_record_identity(source, target)
        identity_input = stable_json({"source": source, "target": target})
        if record_id in record_inputs and record_inputs[record_id] != identity_input:
            raise ValueError(f"colliding generated record id {record_id}")
        record_inputs[record_id] = identity_input
        key_to_record[key] = record_id
        target["hash"] = source_hash(source)
        records[record_id] = target
    catalog_slot = (
        f"FBDATA.lang.{code}" if re.fullmatch(r"[A-Za-z_$][A-Za-z0-9_$]*", code)
        else f"FBDATA.lang[{js_string(code)}]"
    )
    lines = [
        "/* Generated by tools/i18n_catalog.py; do not hand-edit. */",
        "window.FBDATA = window.FBDATA || {};",
        "FBDATA.lang = FBDATA.lang || {};",
        "(function () {",
        "  'use strict';",
        "  var R = {",
    ]
    record_items = sorted(records.items())
    for index, (record_id, record) in enumerate(record_items):
        comma = "," if index + 1 < len(record_items) else ""
        lines.append(f"    {js_string(record_id)}: {json.dumps(record, ensure_ascii=False, separators=(',', ':'))}{comma}")
    lines.extend(
        [
            "  };",
            f"  {catalog_slot} = {{",
            f"    schema: {CATALOG_SCHEMA},",
            f"    code: {js_string(code)},",
            f"    name: {js_string(name)},",
            "    dir: 'ltr',",
            "    entries: {",
        ]
    )
    key_items = sorted(key_to_record.items())
    for index, (key, record_id) in enumerate(key_items):
        comma = "," if index + 1 < len(key_items) else ""
        lines.append(f"      {js_string(key)}: R[{js_string(record_id)}]{comma}")
    lines.append("    },")
    words = locale_words(code)
    lines.append(f"    words: {json.dumps(words, ensure_ascii=False, separators=(',', ':'))},")
    lines.extend(
        [
            f"    pluralCategory: {plural_function(code)}",
        ]
    )
    lines.extend(["  };", "})();", ""])
    return "\n".join(lines)


def write_catalog(
    code: str,
    name: str,
    entries: dict[str, dict[str, Any]],
    meta: dict[str, dict[str, Any]] | None,
    translations: dict[str, dict[str, Any]] | None = None,
) -> Path:
    path = DATA / f"lang_{code}.js"
    path.write_text(
        render_catalog(code, name, entries, translations),
        encoding="utf-8",
        newline="\n",
    )
    return path


def locale_words(code: str) -> dict[str, dict[str, str]]:
    tables = {
        "en": {
            "child": {"m": "son", "f": "daughter", "x": "child"},
            "parent": {"m": "father", "f": "mother", "x": "parent"},
            "sibling": {"m": "brother", "f": "sister", "x": "sibling"},
            "spouse": {"m": "husband", "f": "wife", "x": "spouse"},
            "monarch": {"m": "king", "f": "queen", "x": "monarch"},
            "noble": {"m": "lord", "f": "lady", "x": "noble"},
            "pronoun": {"m": "he", "f": "she", "x": "they"},
            "possess": {"m": "his", "f": "her", "x": "their"},
        },
        "fr": {
            "child": {"m": "fils", "f": "fille", "x": "enfant"},
            "parent": {"m": "père", "f": "mère", "x": "parent"},
            "sibling": {"m": "frère", "f": "sœur", "x": "membre de la fratrie"},
            "spouse": {"m": "époux", "f": "épouse", "x": "conjoint"},
            "monarch": {"m": "roi", "f": "reine", "x": "monarque"},
            "noble": {"m": "seigneur", "f": "dame", "x": "noble"},
            "pronoun": {"m": "il", "f": "elle", "x": "iel"},
            "possess": {"m": "son", "f": "sa", "x": "leur"},
        },
        "de": {
            "child": {"m": "Sohn", "f": "Tochter", "x": "Kind"},
            "parent": {"m": "Vater", "f": "Mutter", "x": "Elternteil"},
            "sibling": {"m": "Bruder", "f": "Schwester", "x": "Geschwister"},
            "spouse": {"m": "Ehemann", "f": "Ehefrau", "x": "Ehepartner"},
            "monarch": {"m": "König", "f": "Königin", "x": "Monarch"},
            "noble": {"m": "Herr", "f": "Dame", "x": "Adeliger"},
            "pronoun": {"m": "er", "f": "sie", "x": "sie"},
            "possess": {"m": "sein", "f": "ihr", "x": "deren"},
        },
        "it": {
            "child": {"m": "figlio", "f": "figlia", "x": "figlio"},
            "parent": {"m": "padre", "f": "madre", "x": "genitore"},
            "sibling": {"m": "fratello", "f": "sorella", "x": "fratello"},
            "spouse": {"m": "marito", "f": "moglie", "x": "coniuge"},
            "monarch": {"m": "re", "f": "regina", "x": "monarca"},
            "noble": {"m": "signore", "f": "dama", "x": "nobile"},
            "pronoun": {"m": "lui", "f": "lei", "x": "loro"},
            "possess": {"m": "suo", "f": "sua", "x": "loro"},
        },
        "es": {
            "child": {"m": "hijo", "f": "hija", "x": "descendiente"},
            "parent": {"m": "padre", "f": "madre", "x": "progenitor"},
            "sibling": {"m": "hermano", "f": "hermana", "x": "hermano"},
            "spouse": {"m": "esposo", "f": "esposa", "x": "cónyuge"},
            "monarch": {"m": "rey", "f": "reina", "x": "monarca"},
            "noble": {"m": "señor", "f": "dama", "x": "noble"},
            "pronoun": {"m": "él", "f": "ella", "x": "elle"},
            "possess": {"m": "su", "f": "su", "x": "su"},
        },
        "pt-BR": {
            "child": {"m": "filho", "f": "filha", "x": "filho(a)"},
            "parent": {"m": "pai", "f": "mãe", "x": "pai/mãe"},
            "sibling": {"m": "irmão", "f": "irmã", "x": "irmão(ã)"},
            "spouse": {"m": "marido", "f": "esposa", "x": "cônjuge"},
            "monarch": {"m": "rei", "f": "rainha", "x": "monarca"},
            "noble": {"m": "senhor", "f": "senhora", "x": "nobre"},
            "pronoun": {"m": "ele", "f": "ela", "x": "ele(a)"},
            "possess": {"m": "dele", "f": "dela", "x": "dele(a)"},
        },
    }
    return tables.get(code, tables["en"])


def plural_function(code: str) -> str:
    if code == "fr":
        return "function (n) { return n >= 0 && n < 2 ? 'one' : 'other'; }"
    return "function (n) { return n === 1 ? 'one' : 'other'; }"


def protect(text: str) -> tuple[str, dict[str, str]]:
    saved: dict[str, str] = {}

    def replace(match: re.Match[str]) -> str:
        marker = f"ZXQTK{len(saved):03d}QXZ"
        saved[marker] = match.group(0)
        return marker

    protected = TOKEN_RE.sub(replace, text)
    protected = EMOJI_RE.sub(replace, protected)
    return protected, saved


def restore(text: str, saved: dict[str, str]) -> str:
    for marker, original in saved.items():
        text = text.replace(marker, original)
    return text


PROTECTED_RE = re.compile(
    rf"(?:{TOKEN_RE.pattern}|{EMOJI_RE.pattern})"
)


def leaf_integrity(source: str, translated: str) -> bool:
    return (
        sorted(TOKEN_RE.findall(source)) == sorted(TOKEN_RE.findall(translated))
        and sorted(EMOJI_RE.findall(source)) == sorted(EMOJI_RE.findall(translated))
    )


class TranslationStopped(Exception):
    """The run stopped before its work was done; completed strings stay cached."""


class RequestPacer:
    """Spaces translation requests and enforces an optional per-run budget.

    One pacer is shared by every locale in a run. After it stops, because the
    budget is spent or the endpoint refused a request, every later request
    raises immediately so a throttled run never keeps calling the endpoint.
    """

    def __init__(
        self,
        max_requests: int | None = None,
        delay: float = 0.0,
        sleep: Any = time.sleep,
    ) -> None:
        self.max_requests = max_requests
        self.delay = delay
        self.sent = 0
        self.stop_reason: str | None = None
        self._sleep = sleep

    def before_request(self) -> None:
        if self.stop_reason is None and (
            self.max_requests is not None and self.sent >= self.max_requests
        ):
            self.stop_reason = f"request budget of {self.max_requests} reached"
        if self.stop_reason is not None:
            raise TranslationStopped(self.stop_reason)
        if self.sent and self.delay > 0:
            self._sleep(self.delay)
        self.sent += 1

    def refuse(self, reason: str) -> TranslationStopped:
        self.stop_reason = reason
        return TranslationStopped(reason)

    def usage(self) -> str:
        if self.max_requests is None:
            return f"{self.sent} requests"
        return f"{self.sent}/{self.max_requests} requests"


# Status codes the unauthenticated endpoint uses when it throttles or blocks a
# client. Retrying these only extends the block, so the run stops instead.
THROTTLE_STATUSES = (403, 429, 503)


def translate_by_segments(
    text: str, target: str, pacer: RequestPacer | None = None
) -> str:
    """Fallback when MT drops a protected token despite marker protection.

    Translate only the prose spans and splice the original placeholders/emoji
    back between them. This is less free to reorder than the normal batch path,
    but it is deterministic and cannot corrupt a runtime message contract.
    """
    pacer = pacer or RequestPacer()
    matches = list(PROTECTED_RE.finditer(text))
    if not matches:
        return google_translate_batch([text], target, pacer)[0]
    spans: list[str] = []
    cursor = 0
    for match in matches:
        spans.append(text[cursor : match.start()])
        cursor = match.end()
    spans.append(text[cursor:])
    nonempty = [span for span in spans if span]
    translated_spans = (
        google_translate_batch(nonempty, target, pacer) if nonempty else []
    )
    translated_iter = iter(translated_spans)
    rebuilt: list[str] = []
    for index, span in enumerate(spans):
        rebuilt.append(next(translated_iter) if span else "")
        if index < len(matches):
            rebuilt.append(matches[index].group(0))
    return "".join(rebuilt)


def fetch_translation(url: str, pacer: RequestPacer) -> Any:
    pacer.before_request()
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 Fallowborn-i18n"})
    try:
        with urllib.request.urlopen(request, timeout=45) as response:
            raw = response.read()
    except urllib.error.HTTPError as error:
        if error.code in THROTTLE_STATUSES:
            raise pacer.refuse(
                f"translation endpoint refused the request (HTTP {error.code})"
            ) from error
        raise
    except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
        raise pacer.refuse(f"translation endpoint unreachable ({error})") from error
    try:
        return json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        # A block page arrives as HTML instead of the JSON array.
        raise pacer.refuse(
            "translation endpoint returned a non-JSON response (likely blocked)"
        ) from error


def google_translate_batch(
    texts: list[str], target: str, pacer: RequestPacer | None = None
) -> list[str]:
    pacer = pacer or RequestPacer()
    protected: list[str] = []
    saves: list[dict[str, str]] = []
    for value in texts:
        safe, kept = protect(value)
        protected.append(safe)
        saves.append(kept)
    markers = [f"ZXQSEP{i:05d}QXZ" for i in range(len(texts) + 1)]
    payload_parts: list[str] = []
    for index, value in enumerate(protected):
        payload_parts.extend((markers[index], value))
    payload_parts.append(markers[-1])
    payload = "\n".join(payload_parts)
    query = urllib.parse.urlencode(
        {"client": "gtx", "sl": "en", "tl": target, "dt": "t", "q": payload}
    )
    url = "https://translate.googleapis.com/translate_a/single?" + query
    body = fetch_translation(url, pacer)
    translated = "".join(part[0] for part in body[0] if part and part[0])
    result: list[str] = []
    for index in range(len(texts)):
        start = translated.find(markers[index])
        end = translated.find(markers[index + 1])
        if start < 0 or end < 0 or end < start:
            raise RuntimeError(f"translation delimiter lost for item {index}")
        value = translated[start + len(markers[index]) : end].strip("\r\n ")
        result.append(restore(value, saves[index]))
    return result


TRANSLATION_BATCH_CHARS = 3500


def load_translation_cache(cache_path: Path) -> dict[str, str]:
    if cache_path.exists():
        return json.loads(cache_path.read_text(encoding="utf-8"))
    return {}


def write_translation_cache(cache_path: Path, cache: dict[str, str]) -> None:
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(
        json.dumps(cache, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
        newline="\n",
    )


def translation_batches(pending: list[tuple[str, str]]) -> list[list[tuple[str, str]]]:
    """Group pending leaves into requests of at most TRANSLATION_BATCH_CHARS."""
    batches: list[list[tuple[str, str]]] = []
    batch: list[tuple[str, str]] = []
    chars = 0
    for item in pending:
        estimate = len(item[1]) + 24
        if batch and chars + estimate > TRANSLATION_BATCH_CHARS:
            batches.append(batch)
            batch = []
            chars = 0
        batch.append(item)
        chars += estimate
    if batch:
        batches.append(batch)
    return batches


def translation_work(
    leaves: dict[str, str], cache: dict[str, str]
) -> tuple[list[tuple[str, str]], list[tuple[str, str]]]:
    """Return (cached leaves needing repair, uncached leaves) in source order."""
    repairs = [
        (key, source) for key, source in leaves.items()
        if key in cache and not leaf_integrity(source, cache[key])
    ]
    pending = [(key, source) for key, source in leaves.items() if key not in cache]
    return repairs, pending


def translation_leaves(
    inv: Inventory,
) -> tuple[dict[str, str], dict[str, dict[str, Any]]]:
    leaves: dict[str, str] = {}

    def collect(value: Any) -> None:
        if isinstance(value, str):
            key = fnv1a_utf16(value)
            old = leaves.get(key)
            if old is not None and old != value:
                raise ValueError(f"colliding translation cache key {key}")
            leaves[key] = value
        elif isinstance(value, dict):
            for key, child in value.items():
                if key not in ("select", "param"):
                    collect(child)

    unique_records: dict[str, dict[str, Any]] = {}
    for source in inv.entries.values():
        unique_records.setdefault(stable_json(source), source)
    for source in unique_records.values():
        collect(source)
    return leaves, unique_records


def translate_inventory(
    inv: Inventory,
    code: str,
    cache_path: Path,
    pacer: RequestPacer | None = None,
) -> dict[str, dict[str, Any]] | None:
    """Translate uncached leaves and return the locale's records.

    Returns None when the pacer stops the run first. Every string finished
    before the stop is already in the cache file, so rerunning the same
    command continues where this run ended.
    """
    pacer = pacer or RequestPacer()
    cache = load_translation_cache(cache_path)
    leaves, unique_records = translation_leaves(inv)
    repairs, pending = translation_work(leaves, cache)
    dirty = False
    repaired = 0
    done = 0
    try:
        for key, source in repairs:
            translated = translate_by_segments(source, code, pacer)
            if not leaf_integrity(source, translated):
                raise RuntimeError(f"{code}: AI repair could not preserve tokens/emoji for {key}")
            cache[key] = translated
            dirty = True
            repaired += 1
        if repaired:
            write_translation_cache(cache_path, cache)
            dirty = False
            print(f"{code}: repaired {repaired} cached strings", flush=True)

        for batch in translation_batches(pending):
            values = google_translate_batch([item[1] for item in batch], code, pacer)
            for (key, source), translated in zip(batch, values):
                if not leaf_integrity(source, translated):
                    translated = translate_by_segments(source, code, pacer)
                if not leaf_integrity(source, translated):
                    raise RuntimeError(f"{code}: AI translation corrupted tokens/emoji for {key}")
                cache[key] = translated
                dirty = True
                done += 1
            write_translation_cache(cache_path, cache)
            dirty = False
            print(
                f"{code}: translated {done}/{len(pending)} new strings "
                f"({pacer.usage()})",
                flush=True,
            )
    except TranslationStopped as stopped:
        repairs_left, pending_left = translation_work(leaves, cache)
        remaining = len(repairs_left) + len(pending_left)
        print(
            f"{code}: stopped: {stopped}; {remaining} strings still need translation",
            flush=True,
        )
        return None
    finally:
        # Keep every finished string, including part of an interrupted batch.
        if dirty:
            write_translation_cache(cache_path, cache)

    def translated_record(source: dict[str, Any]) -> dict[str, Any]:
        def walk(value: Any, key: str | None = None) -> Any:
            if isinstance(value, str):
                if key in ("select", "param"):
                    return value
                return cache[fnv1a_utf16(value)]
            if isinstance(value, dict):
                return {child_key: walk(child, child_key) for child_key, child in value.items()}
            return value

        return walk(source)

    by_identity = {
        record_json: translated_record(source)
        for record_json, source in unique_records.items()
    }
    return {key: by_identity[stable_json(source)] for key, source in inv.entries.items()}


def validate_translation(
    source: dict[str, Any], translated: dict[str, Any], key: str
) -> list[str]:
    errors: list[str] = []
    if not aligned_records(source, translated, lambda _source, _target: True):
        errors.append(f"{key}: selector shape mismatch")
        return errors
    if not aligned_records(
        source,
        translated,
        lambda source_leaf, target_leaf:
            token_instances(source_leaf) == token_instances(target_leaf),
    ):
        errors.append(f"{key}: placeholder mismatch")
    if not aligned_records(
        source,
        translated,
        lambda source_leaf, target_leaf:
            sorted(EMOJI_RE.findall(source_leaf)) ==
            sorted(EMOJI_RE.findall(target_leaf)),
    ):
        errors.append(f"{key}: emoji mismatch")
    return errors


PLURAL_CASES = {"zero", "one", "two", "few", "many", "other"}


def aligned_records(
    source: dict[str, Any],
    translated: dict[str, Any],
    leaf_check: Any,
) -> bool:
    if isinstance(source.get("text"), str):
        return (
            isinstance(translated.get("text"), str)
            and leaf_check(source["text"], translated["text"])
        )
    source_forms = source.get("forms")
    target_forms = translated.get("forms")
    if not isinstance(source_forms, dict) or not isinstance(target_forms, dict):
        return False

    def aligned_leaf(source_leaf: Any, target_leaf: Any, depth: int) -> bool:
        if isinstance(source_leaf, str):
            return isinstance(target_leaf, str) and leaf_check(source_leaf, target_leaf)
        if (
            not isinstance(source_leaf, dict)
            or not isinstance(target_leaf, dict)
            or depth > 1
            or source_leaf.get("select") != target_leaf.get("select")
            or source_leaf.get("param") != target_leaf.get("param")
            or not isinstance(source_leaf.get("cases"), dict)
            or not isinstance(target_leaf.get("cases"), dict)
        ):
            return False
        source_cases = source_leaf["cases"]
        target_cases = target_leaf["cases"]
        for case, child in source_cases.items():
            if case not in target_cases or not aligned_leaf(
                child, target_cases[case], depth + 1
            ):
                return False
        for case, child in target_cases.items():
            if case in source_cases:
                continue
            # A locale may add CLDR plural categories absent from English.
            # The English `other` leaf is their source/token contract.
            if (
                source_leaf.get("select") != "plural"
                or case not in PLURAL_CASES
                or not aligned_leaf(source_cases["other"], child, depth + 1)
            ):
                return False
        return True

    return aligned_leaf(source_forms, target_forms, 0)


def record_shape(value: Any, depth: int = 0) -> Any:
    if isinstance(value, str):
        return "text"
    if not isinstance(value, dict):
        return ("invalid", type(value).__name__)
    if "text" in value:
        return ("record-text",)
    if "forms" in value:
        return ("record-forms", record_shape(value["forms"], depth))
    selector = value.get("select")
    param = value.get("param")
    cases = value.get("cases")
    if (
        depth > 1
        or selector not in ("plural", "value")
        or not isinstance(param, str)
        or not param
        or not isinstance(cases, dict)
        or "other" not in cases
    ):
        return ("invalid-selector",)
    return (
        selector,
        param,
        tuple(
            (case, record_shape(child, depth + 1))
            for case, child in sorted(cases.items())
        ),
    )


def command_extract(args: argparse.Namespace) -> int:
    inv = build_inventory()
    malformed = [
        key for key, record in inv.entries.items()
        if "invalid" in stable_json(record_shape(record))
    ]
    if malformed:
        raise SystemExit(
            "invalid English catalog record shape: " + ", ".join(malformed[:20])
        )
    term_errors = term_placeholder_errors(inv.entries)
    if term_errors:
        raise SystemExit("invalid term placeholders: " + "; ".join(term_errors[:20]))
    path = write_catalog("en", "English", inv.entries, inv.meta)
    manifest_path = ROOT / "tools" / "i18n_manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "schema": CATALOG_SCHEMA,
                "hashSchema": HASH_SCHEMA,
                "entries": inv.meta,
            },
            ensure_ascii=False,
            indent=2,
            sort_keys=True,
        )
        + "\n",
        encoding="utf-8",
        newline="\n",
    )
    report = {
        "schema": CATALOG_SCHEMA,
        "hashSchema": HASH_SCHEMA,
        "entries": len(inv.entries),
        "uniqueRecords": len({stable_json(record) for record in inv.entries.values()}),
        "words": sum(
            len(re.findall(r"\b[\w’'-]+\b", stable_json(record), flags=re.UNICODE))
            for record in {stable_json(v): v for v in inv.entries.values()}.values()
        ),
    }
    report_path = I18N / "i18n-coverage.json"
    report_path.write_text(
        json.dumps(report, indent=2) + "\n", encoding="utf-8", newline="\n"
    )
    human_path = I18N / "i18n-coverage.md"
    human_path.write_text(
        "# i18n extraction coverage\n\n"
        f"- Catalog schema: {CATALOG_SCHEMA}\n"
        f"- Hash schema: {HASH_SCHEMA}\n"
        f"- Keys: {report['entries']}\n"
        f"- Unique English records: {report['uniqueRecords']}\n"
        f"- Approximate source words: {report['words']}\n"
        "- Routed inventory: structured event/data fields, durable messages, "
        "explicit localization calls, static HTML, and UI literal aliases.\n"
        "- Intentional exceptions: generated personal/place/realm names, "
        "mod-authored text without a matching catalog, legacy rendered save text, "
        "and the changelog.\n",
        encoding="utf-8",
        newline="\n",
    )
    print(
        f"wrote {path.relative_to(ROOT)} and "
        f"{manifest_path.relative_to(ROOT)}: {report}"
    )
    return 0


TRANSLATE_INCOMPLETE = 3


def command_translate_plan(inv: Inventory, locales: Iterable[str]) -> int:
    """Report remaining translation work without contacting the endpoint."""
    leaves, _unique_records = translation_leaves(inv)
    total_requests = 0
    for code in locales:
        cache = load_translation_cache(I18N / "i18n-cache" / f"{code}.json")
        repairs, pending = translation_work(leaves, cache)
        batches = len(translation_batches(pending))
        requests = batches + len(repairs)
        total_requests += requests
        chars = sum(len(source) for _key, source in pending)
        print(
            f"{code}: {len(pending)} new strings ({chars} characters) in about "
            f"{batches} requests; {len(repairs)} cached strings need repair"
        )
    print(
        f"about {total_requests} requests in total; fallback retries for "
        "dropped placeholders can add more"
    )
    return 0


def command_translate(args: argparse.Namespace) -> int:
    inv = build_inventory()
    names = {"fr": "Français", "de": "Deutsch", "it": "Italiano", "es": "Español",
             "pt-BR": "Português (Brasil)"}
    for code in args.locales:
        if code not in names:
            raise SystemExit(f"unsupported target locale: {code}")
    if args.max_requests is not None and args.max_requests < 1:
        raise SystemExit("--max-requests must be at least 1")
    if args.delay < 0:
        raise SystemExit("--delay cannot be negative")
    if args.plan:
        return command_translate_plan(inv, args.locales)
    pacer = RequestPacer(args.max_requests, args.delay)
    incomplete: list[str] = []
    for code in args.locales:
        cache = I18N / "i18n-cache" / f"{code}.json"
        translated = translate_inventory(inv, code, cache, pacer)
        if translated is None:
            # The catalog needs every leaf, so it waits for a later stage.
            incomplete.append(code)
            continue
        errors: list[str] = []
        for key, source in inv.entries.items():
            errors.extend(validate_translation(source, translated[key], key))
        if errors:
            print("\n".join(errors[:100]), file=sys.stderr)
            raise SystemExit(f"{code}: {len(errors)} validation errors")
        path = write_catalog(code, names[code], inv.entries, None, translated)
        print(f"wrote {path.relative_to(ROOT)} ({len(inv.entries)} entries)")
    if incomplete:
        print(
            f"incomplete after {pacer.usage()}: {' '.join(incomplete)}. Progress is "
            "saved in i18n/i18n-cache; rerun the same command later to continue.",
            file=sys.stderr,
        )
        return TRANSLATE_INCOMPLETE
    return 0


def read_generated_catalog(path: Path) -> tuple[dict[str, dict[str, Any]], dict[str, str]]:
    records: dict[str, dict[str, Any]] = {}
    key_to_record: dict[str, str] = {}
    record_rx = re.compile(
        r'^\s{4}("(?:\\.|[^"\\])*"):\s+(\{.*\}),?$'
    )
    key_rx = re.compile(
        r'^\s{6}("(?:\\.|[^"\\])*"):\s+R\[("(?:\\.|[^"\\])*")\],?$'
    )
    for line in path.read_text(encoding="utf-8").splitlines():
        record_match = record_rx.match(line)
        if record_match:
            records[json.loads(record_match.group(1))] = json.loads(record_match.group(2))
            continue
        key_match = key_rx.match(line)
        if key_match:
            key_to_record[json.loads(key_match.group(1))] = json.loads(key_match.group(2))
    return records, key_to_record


def command_validate(args: argparse.Namespace) -> int:
    inv = build_inventory()
    expected = DATA / "lang_en.js"
    original = expected.read_text(encoding="utf-8") if expected.exists() else None
    generated = render_catalog("en", "English", inv.entries)
    if original is None:
        print("data/lang_en.js is missing; run: python tools/i18n_catalog.py extract", file=sys.stderr)
        return 1
    if original != generated:
        print("data/lang_en.js is stale; run: python tools/i18n_catalog.py extract", file=sys.stderr)
        return 1
    term_errors = term_placeholder_errors(inv.entries)
    if term_errors:
        print("\n".join(term_errors[:100]), file=sys.stderr)
        return 1
    print(f"English catalog current: {len(inv.entries)} keys")
    for code in args.locales:
        path = DATA / f"lang_{code}.js"
        if not path.exists():
            print(f"missing {path.relative_to(ROOT)}", file=sys.stderr)
            return 1
        text = path.read_text(encoding="utf-8")
        if (
            f"schema: {CATALOG_SCHEMA}," not in text
            or f"code: {js_string(code)}," not in text
            or "dir: 'ltr'," not in text
        ):
            print(f"{code}: catalog metadata mismatch", file=sys.stderr)
            return 1
        try:
            records, key_to_record = read_generated_catalog(path)
        except (json.JSONDecodeError, ValueError) as error:
            print(f"{code}: generated catalog cannot be parsed: {error}", file=sys.stderr)
            return 1
        locale_keys = set(key_to_record)
        expected_keys = set(inv.entries)
        missing_keys = expected_keys - locale_keys
        orphan_keys = locale_keys - expected_keys
        if missing_keys or orphan_keys:
            print(
                f"{code}: {len(missing_keys)} missing keys, "
                f"{len(orphan_keys)} orphan keys",
                file=sys.stderr,
            )
            return 1
        errors: list[str] = []
        for key, source in inv.entries.items():
            record_id = key_to_record[key]
            target = records.get(record_id)
            if target is None:
                errors.append(f"{key}: mapped record is absent")
                continue
            target_without_hash = {
                child_key: child
                for child_key, child in target.items()
                if child_key != "hash"
            }
            if record_id != catalog_record_identity(source, target_without_hash):
                errors.append(f"{key}: record identity does not match its source and target")
                continue
            if target.get("hash") != source_hash(source):
                errors.append(f"{key}: source hash is stale")
                continue
            errors.extend(validate_translation(source, target, key))
        unused_records = set(records) - set(key_to_record.values())
        if unused_records:
            errors.append(f"{len(unused_records)} unreferenced generated records")
        if errors:
            print("\n".join(f"{code}: {error}" for error in errors[:100]), file=sys.stderr)
            print(f"{code}: {len(errors)} catalog validation errors", file=sys.stderr)
            return 1
        print(
            f"{code}: catalog contains all {len(inv.entries)} keys with current "
            "hashes, selectors, tokens, and emoji"
        )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    extract = sub.add_parser("extract")
    extract.set_defaults(func=command_extract)
    translate = sub.add_parser("translate")
    translate.add_argument("locales", nargs="+", choices=("fr", "de", "it", "es", "pt-BR"))
    translate.add_argument(
        "--max-requests",
        type=int,
        default=None,
        help="stop cleanly after this many translation requests across all "
        "locales; rerun later to continue from the cache",
    )
    translate.add_argument(
        "--delay",
        type=float,
        default=1.0,
        help="seconds to wait between translation requests (default 1.0)",
    )
    translate.add_argument(
        "--plan",
        action="store_true",
        help="report remaining strings and estimated requests without translating",
    )
    translate.set_defaults(func=command_translate)
    validate = sub.add_parser("validate")
    validate.add_argument("locales", nargs="*", default=("fr", "de", "it", "es", "pt-BR"))
    validate.set_defaults(func=command_validate)
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
