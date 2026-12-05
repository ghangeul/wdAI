"""
wdAI — Google Cloud Run Server + Live Singapore News Proxy (CNA & Zaobao)
Listens on 0.0.0.0:$PORT (default 8080) with zero external Python packages.
"""

import html
import http.server
import json
import os
import re
import socketserver
import urllib.parse
import urllib.request

PORT = int(os.environ.get("PORT", "8080"))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "application/rss+xml, application/xml, text/xml, text/html, */*",
    "Accept-Language": "en-SG,en;q=0.9",
}


def clean_text(raw: str) -> str:
    if not raw:
        return ""
    text = re.sub(r"<!\[CDATA\[([\s\S]*?)\]\]>", r"\1", raw)
    text = re.sub(r"<[^>]+>", " ", text)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def http_get(url: str, timeout: int = 8) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def fetch_cna_singapore() -> dict:
    try:
        xml = http_get(
            "https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml&category=10416"
        )
        items = []
        for block in re.findall(r"<item>([\s\S]*?)</item>", xml, re.IGNORECASE):
            if len(items) >= 3:
                break
            title_m = re.search(r"<title>([\s\S]*?)</title>", block, re.IGNORECASE)
            desc_m = re.search(r"<description>([\s\S]*?)</description>", block, re.IGNORECASE)
            link_m = re.search(r"<link>([\s\S]*?)</link>", block, re.IGNORECASE)
            date_m = re.search(r"<pubDate>([\s\S]*?)</pubDate>", block, re.IGNORECASE)
            title = clean_text(title_m.group(1) if title_m else "")
            if title:
                items.append(
                    {
                        "title": title,
                        "snippet": clean_text(desc_m.group(1) if desc_m else ""),
                        "url": clean_text(link_m.group(1) if link_m else "")
                        or "https://www.channelnewsasia.com/singapore",
                        "pubDate": clean_text(date_m.group(1) if date_m else "Latest"),
                    }
                )
        if items:
            return {"live": True, "source": "CNA Singapore", "items": items}
    except Exception:
        pass

    try:
        page = http_get("https://www.channelnewsasia.com/singapore")
        items = []
        seen = set()
        for href, inner in re.findall(
            r'<a[^>]+href="(/singapore/[^"#?]+)"[^>]*>([\s\S]*?)</a>', page, re.IGNORECASE
        ):
            title = clean_text(inner)
            if (
                len(title) > 22
                and title not in seen
                and not re.search(r"\b(video|watch|listen|podcast)\b", title, re.IGNORECASE)
            ):
                seen.add(title)
                items.append(
                    {
                        "title": title,
                        "snippet": "",
                        "url": f"https://www.channelnewsasia.com{href}",
                        "pubDate": "Latest",
                    }
                )
            if len(items) >= 3:
                break
        if items:
            return {"live": True, "source": "CNA Singapore", "items": items}
    except Exception:
        pass

    return {"live": False, "source": "CNA Singapore", "items": []}


def fetch_zaobao_singapore() -> dict:
    try:
        page = http_get("https://www.zaobao.com.sg/en/news/singapore")
        items = []
        seen = set()

        for ld_raw in re.findall(
            r'<script[^>]*type="application/ld\+json"[^>]*>([\s\S]*?)</script>',
            page,
            re.IGNORECASE,
        ):
            try:
                data = json.loads(ld_raw)
                elements = data.get("itemListElement", []) if isinstance(data, dict) else []
                for el in elements:
                    item_obj = el.get("item", {}) if isinstance(el, dict) else {}
                    title = clean_text(el.get("name") or item_obj.get("headline") or "")
                    url = el.get("url") or item_obj.get("url") or "https://www.zaobao.com.sg/en/news/singapore"
                    if len(title) > 15 and title not in seen:
                        seen.add(title)
                        items.append(
                            {
                                "title": title,
                                "snippet": clean_text(item_obj.get("description") or ""),
                                "url": url,
                                "pubDate": "Latest",
                            }
                        )
                    if len(items) >= 2:
                        break
            except Exception:
                continue
            if len(items) >= 2:
                break

        if len(items) < 2:
            for href, inner in re.findall(
                r'<a[^>]+href="((?:https://www\.zaobao\.com\.sg)?/en/news/singapore/[^"#?]+)"[^>]*>([\s\S]*?)</a>',
                page,
                re.IGNORECASE,
            ):
                title = clean_text(inner)
                if len(title) > 18 and title not in seen:
                    seen.add(title)
                    full_url = href if href.startswith("http") else f"https://www.zaobao.com.sg{href}"
                    items.append(
                        {
                            "title": title,
                            "snippet": "",
                            "url": full_url,
                            "pubDate": "Latest",
                        }
                    )
                if len(items) >= 2:
                    break

        if items:
            return {"live": True, "source": "Zaobao Singapore", "items": items}
    except Exception:
        pass

    return {"live": False, "source": "Zaobao Singapore", "items": []}


def translate_text(text: str, target_lang: str) -> str:
    if not text or not target_lang or target_lang == "en":
        return text
    lang_map = {"zh": "zh-CN", "ms": "ms", "ta": "ta", "en": "en"}
    tl = lang_map.get(target_lang, target_lang)
    try:
        q = urllib.parse.quote(text[:1800])
        url = f"https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={tl}&dt=t&q={q}"
        raw = http_get(url, timeout=6)
        data = json.loads(raw)
        translated = "".join(part[0] for part in (data[0] or []) if part and part[0])
        return translated.strip() or text
    except Exception:
        return text


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


class WdAIHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/news":
            qs = urllib.parse.parse_qs(parsed.query)
            source = (qs.get("source") or ["all"])[0]
            payload = {}
            if source in ("cna", "all"):
                payload["cna"] = fetch_cna_singapore()
            if source in ("zaobao", "all"):
                payload["zaobao"] = fetch_zaobao_singapore()
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/api/translate":
            qs = urllib.parse.parse_qs(parsed.query)
            text = (qs.get("text") or [""])[0]
            tl = (qs.get("tl") or ["en"])[0]
            result = {"translated": translate_text(text, tl)}
            body = json.dumps(result, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if parsed.path == "/":
            self.path = "/index.html"
        return super().do_GET()


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", PORT), WdAIHandler) as httpd:
        print(f"wdAI listening on 0.0.0.0:{PORT}", flush=True)
        httpd.serve_forever()
