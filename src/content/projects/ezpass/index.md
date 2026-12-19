---
title: EZpass
tagline: A desktop password manager with browser autofill
summary: An open-source password manager with a Qt interface and a Chrome extension that fills in saved logins.
category: software
status: archived
date: 2023-05-20
cover: ./ui.png
coverAlt: EZpass window with a table of saved sites, usernames and hidden passwords
logo: ./logo.png
repos:
  - { label: EZpass, url: https://github.com/cosmosapien200/EZpass }
stack: [Python, Qt, Cryptography, JavaScript, Chrome extension]
---

## What it does

Credentials live in an encrypted file, unlocked with a master password. The desktop app manages them, and a Chrome extension asks the app for a login when you reach a supported site.

<video controls muted playsinline preload="none" width="688" height="566" poster="/video/ezpass-autofill.jpg" aria-label="EZpass filling in a login form"><source src="/video/ezpass-autofill.mp4" type="video/mp4"></video>

## Status

This was a learning project and never left alpha. Please don't trust it with real passwords.
