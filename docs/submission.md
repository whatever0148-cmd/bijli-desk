# Open Agentic Web Challenge: submission text for Bijli Desk

Ahmed pastes these into the submission form. Fields marked "his" need him.

## Project name

Bijli Desk بجلی ڈیسک

## One line

A Pakistan electricity bill checker and 200-unit planner whose agents get every rupee
from NEPRA's notified tariff code, and share that code with any other agent site.

## URLs

- Site: https://whatever0148-cmd.github.io/bijli-desk/
- Network: https://whatever0148-cmd.github.io/bijli-desk/bijli_desk.network.json
- Manifest: https://whatever0148-cmd.github.io/bijli-desk/agent-manifest.json
- Code: https://github.com/whatever0148-cmd/bijli-desk
- Video: (his: YouTube link after upload)

## Description

Most households in Pakistan pay on a slab tariff with a hard edge at 200 units. A
protected household pays Rs 13.01 a unit for 101 to 200 units. One unit over 200 bills the
whole month at unprotected rates and ends protected status for 6 months. For a 2 kW home,
200 units is Rs 2,955 before taxes and 201 units is Rs 7,353.10. Families find out when
the bill arrives.

Bijli Desk answers three questions with the notified numbers: is my bill right, how many
units are left before the price jumps, and how do I stay under it. It speaks English, Urdu
and Roman Urdu, the way people actually type.

The bill check can fill in the fuel and quarterly adjustments NEPRA notified for December to
February bills, and sums up the result in Urdu as well as English.

The bill check and the month planner are plain JavaScript on the page, with tests, and
work with no AI. The assistant is a two-agent network that runs in the visitor's browser:
the front agent talks to the visitor and calls the tariff tools, and a planner agent runs
the month plan (pace, daily budget, which of the visitor's own appliances to run less).
Every rupee amount comes from a tool result, never from the model. The agents say what
the site cannot do (taxes, future fuel adjustments, K-Electric) and never ask for a
consumer number, CNIC or name.

The action bridge shares six read-only tools with every agent site, so a solar, budget
or utility assistant anywhere on the open agentic web can get Pakistan's notified tariff
math instead of guessing it.

## How it uses the spec

- Published `agent-manifest.json`, resolved network JSON built from HOCON, `links.json`,
  `.well-known` discovery files, and the reference browser runtime.
- Two agents with separate workflows; the planner gets only the request text.
- Eight grounded site actions (six reads, one reversible write that fills the page's form,
  one page-state read), with input schemas the runtime validates before anything runs.
- An action bridge with `callerOrigins: ["*"]` for the six public reads only.
- BYOK through the runtime's settings panel; peer policy closed; no keys in public files.
- 35 tests, including one that checks every bill from 0 to 1,000 units against a separately
  written sum of the schedule.
- The challenge's conformance check passes in full, files and page (run in headless Chrome
  on Dec 19); the repository's workflow runs the page check in Chrome on every push.

## How to test it for free

Open the live page and use the bill check and month planner, which need no AI. For the
assistant, open ⚙ AI model settings and select Connect with OpenRouter: it makes a key on
a free OpenRouter account and uses a free model, with no card needed. A Google AI Studio or
Groq free-tier key, or an Otari key, also works. If it says the free model is busy (HTTP 429), open Advanced settings, set Model to `nvidia/nemotron-3.5-super-vl:free` and select Save and start. On Dec 19, 2026 the default free model was rate-limited upstream, and this one answered using the site's own tools.

## Impact

Every household on the 11 ex-WAPDA distribution companies' residential tariff below 5 kW
can use it. It needs only numbers printed on the bill: no account, no sign-in, no
consumer number. The page works with no AI key, and the shared tools let other agent
sites reuse the same checked numbers.

## AI use

Built with an AI coding assistant (Claude), which wrote most of the code, with me directing and
reviewing.

## Built with

JavaScript, HTML, CSS, Open Agentic Web runtime (Neuro SAN HOCON data model), Node.js test
runner, GitHub Pages.

## Otari feedback (his, if he uses Otari)

One or two sentences in his own words after he tries the assistant with an Otari key.
