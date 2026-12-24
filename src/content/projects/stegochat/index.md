---
title: StegoChat
tagline: Hiding a conversation inside ordinary images
summary: An experiment in covert messaging. Messages travel inside images, with AI-generated cover content so the exchange looks like everyday chat.
category: software
status: prototype
date: 2026-03-28
repos:
  - { label: StegoChat, url: https://github.com/cosmosapien200/StegoChat }
thumb: ./thumb.png
stack: [Python, Flask, OpenCV, Sentence Transformers, Local LLM, Docker]
---

## The idea

Encryption hides what you said. It does not hide that you said something. StegoChat explores the second half: concealing that a private message was sent at all.

## How it works

A message is written into the data of an image. The image looks normal to anyone who sees it, and the recipient extracts the text at the other end.

Two embedding methods are implemented:

- **Pixel-level (LSB)** changes the lowest bit of each colour value. It holds a lot, but does not survive recompression.
- **JPEG coefficients (DCT)** hides data in the compressed image's own frequency coefficients, so the result is still a regular JPEG.

## Making the cover believable

A random picture in a chat looks suspicious. StegoChat runs a language model locally to generate cover conversation, and picks an image that fits it: a library of memes is indexed with sentence embeddings, and the closest match to the conversation is used.

## Limits

This is an educational project. Steganography conceals a message but is not a replacement for encryption, and it has not been tested against serious steganalysis.
