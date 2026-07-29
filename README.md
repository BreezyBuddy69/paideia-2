# PAIDEIA — Lab

Globale Schwester von LG KI: eine App, die die Vision der KI-Bildungsavatare
für benachteiligte Menschen weltweit beschreibt **und erlebbar macht** —
mit sprechendem Avatar „Amara" (Sable2-Hologramm-Bubble, Web Speech STT/TTS).

Isolierte Test-/Weiterentwicklungs-Kopie von `paideia/` (eigener lokaler
Port 8200 zum Testen). Fertige Verbesserungen von hier zurück nach
`paideia/` übernehmen, wenn sie sich bewährt haben.

Eine Datei, kein Framework: `index.html` einfach im Browser öffnen
(Chrome/Edge für den Sprachmodus; Firefox bekommt Text-Fallback), oder
lokal servieren:

```bash
npm install
npm run serve        # → http://localhost:8200
npm run smoke-test    # Playwright-Rauchtest (Landing, Auth-Flow, Voice-Overlay)
```

## Neu in dieser Kopie: Community-Wall

Öffentliche Sterne-Bewertungen + Kommentare (Abschnitt „Stimmen") — nutzt
den bereits vorhandenen Login (kein neues Auth-System). Lesen ist immer
öffentlich, Schreiben braucht ein Konto (Token wird wie beim Auth-Flow im
Body mitgeschickt, nicht als Header — gleiche Konvention wie
`paideia-auth`). Daten liegen dauerhaft ausserhalb der Seite selbst (n8n
Data Table `paideia_reviews`), überleben also ein Redeploy oder einen
Domain-Wechsel.

**Live und getestet:** n8n-Workflow „PAIDEIA — Reviews (Community Wall)"
(aktiv, Webhook-Pfad `paideia-reviews`), Data Table `paideia_reviews`.
End-to-End verifiziert: Signup → Bewertung erstellen → in der Liste sehen
→ liken. Validierung serverseitig (Sterne 1–5, Kategorie lob/idee/bug,
Text 1–600 Zeichen, Rate-Limit 6 neue Bewertungen/like 40/Stunde/IP,
denselben Mustern wie `paideia-auth`). Test-Daten wurden nach der
Verifikation wieder gelöscht — die Wall ist produktionsbereit und leer.

Vertrag:

```
GET  {reviewsUrl}                                → { ok, avg, count, reviews: [{ id, name, stars, category, text, created_at, likes }] }
POST {reviewsUrl}  { action:'create', token, stars, category, text }  → { ok, review } | { ok:false, reply }
POST {reviewsUrl}  { action:'like', id }          (kein Login nötig — ein Like pro Gerät via localStorage) → { ok, likes }
```

Auch neu: Impressum/Datenschutz (als Overlay in derselben Datei, Footer-
Link), Open-Graph/Twitter-Meta + `og.png` für Link-Vorschauen.

## Zurück nach `paideia/` übernehmen

Diese Kopie ist bewusst isoliert getestet. Wenn dir die Änderungen
gefallen, `index.html`, `og.png`, `manifest.webmanifest` (unverändert) und
`scripts/smoke-test.mjs` einfach nach `../paideia/` kopieren — der neue
n8n-Workflow und die Data Table sind bereits produktiv und brauchen dafür
keine weitere Änderung.

## Echtes KI-Modell anschliessen (n8n, LGKI-Muster)

In `index.html` oben:

```js
const CONFIG = { webhookUrl: 'https://…/webhook/paideia-amara', tier: 'free', authUrl: 'https://…/webhook/paideia-auth', reviewsUrl: 'https://…/webhook/paideia-reviews' };
```

Vertrag Chat: `POST {message, lang, tier}` → `{reply}`.
- **Free-Modell:** `nvidia/nemotron-3-ultra-550b-a55b:free` (OpenRouter, 1M Kontext, $0)
  — *nicht* `tencent/hy3:free` (läuft aus).
- **Plus:** stärkeres Modell (DeepSeek-V4-Klasse) + natürliche Stimme (z. B. Kokoro-TTS).
- Sprachmodus selbst = Web Speech API im Browser → **null Tokenkosten**.

Konzept & Ziele: [../paideia-MASTER-PROMPT.md](../paideia-MASTER-PROMPT.md)
