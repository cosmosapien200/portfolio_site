---
title: WebErrand
tagline: A local second brain for web chores
summary: Your AI agent hands over a whole browser chore in one call, and WebErrand finishes it with the cheapest path that works. Often that means no AI inference at all.
category: ai
status: prototype
date: 2026-12-12
featured: 1
cover: ./cover.jpg
coverAlt: WebErrandMCP title art, a glowing brain at a desk passing browser tasks to a small robot
video: { src: /video/weberrand.mp4, length: '4:25' }
demo: https://cosmosapien200.github.io/jev-flight-deck/
repos:
  - { label: jev, url: https://github.com/cosmosapien200/jev }
links:
  - { label: Hackathon entry, url: 'https://lablab.build/ai-hackathons/agent-stack-48-ai-agents-hackathon/cosmosapiens/weberrandmcp-local-second-brain-for-web-chores' }
metrics:
  - { value: 33/33, label: test chores completed by the local 4B model }
  - { value: 63% fewer, label: prompt tokens than a one-action-per-call loop }
  - { value: 0.84 s, label: median time to repeat a learned chore }
stack: [Python, MCP, Playwright, llama.cpp, Qwen3.5-4B, FastAPI, React]
team: [Lokesh Prithivi, Sanjay Vijayakumar]
---

## The problem

Frontier agents waste money on browser work. Every click is one expensive model call, and every call resends a huge dump of the page. Filling in a form or sending a message can take dozens of calls and tens of thousands of tokens.

## The idea

Let the big model plan and let something smaller do the clicking. Claude, or any agent that speaks MCP, hands WebErrand a bounded chore in a single tool call. WebErrand then tries three paths, cheapest first:

1. **Skill cache.** If a similar chore worked before, it is replayed with the new values. No inference.
2. **Direct steps.** The big model can name steps by meaning, such as *button "Send" near "Bob"*. These are resolved against the page by plain code. No inference.
3. **Local model.** Only when the first two can't finish, Qwen3.5-4B reads a compact snapshot of the page and plans a batch of actions on a consumer GPU.

Most routine steps turned out to need no model at all, so the local model became the fallback rather than the main path.

## Keeping it honest

A small model will happily claim it is done. Three things keep it in check:

- **Grammar-constrained decoding** means the model cannot invent an element that is not on the page.
- **A plan audit** holds back submit clicks until every requested value has been entered.
- **Checks against page state**, not the model's word, decide whether a chore succeeded.

Payments, credentials and irreversible steps wait for a person to confirm, and every step is logged.

## Results

Everything ran on one RTX 3060 (12 GB) with llama.cpp and headless Chromium. Success was judged against the test app's recorded state.

| Configuration | Success | Median time | Prompt tokens per chore |
|---|---|---|---|
| One action per call (the usual loop) | 30/33 | 4.21 s | 3,987 |
| WebErrand, local model | 33/33 | 4.57 s | 1,490 |
| WebErrand, skill cache | 33/33 | 0.84 s | 188 |
| WebErrand, direct steps | 36/36 | 0.80 s | 109 |

Across the 11 test chores, the calling model went from 50 tool calls to 10. On the public MiniWoB++ benchmark, the 4B model completed 55.9% of actionable tasks, so there is still plenty to improve on unfamiliar pages.

## Background

We built this in 48 hours for the Agent Stack 48 hackathon on lablab.ai. It was code-named JEV, which is why the repository and parts of the demo still use that name. The demo site replays real recorded runs.
