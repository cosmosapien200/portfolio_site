---
title: ScanForge
tagline: Low-cost 3D scanning with the phone you already have
summary: A motorized turntable and a phone app that work together to photograph a small object from every angle, ready for photogrammetry.
category: embedded
status: prototype
date: 2025-08-30
featured: 4
logo: ./logo.png
repos:
  - { label: turntable firmware, url: https://github.com/cosmosapien200/scanForge_EM }
  - { label: phone app, url: https://github.com/cosmosapien200/scanForge_App }
thumb: ./thumb.png
stack: [ESP32, ESP-IDF, C, BLE, Flutter, Photogrammetry]
---

## The problem

Photogrammetry can build a 3D model from ordinary photos, but it needs many of them, evenly spaced around the object. Taking them by hand is slow and easy to get wrong. ScanForge automates that part.

## How it works

The object sits on a turntable driven by a stepper motor and an ESP32. A Flutter app on the phone takes the pictures. The two stay in step over Bluetooth Low Energy:

1. The app sends **START**.
2. The turntable rotates 5 degrees, stops and replies **SHOOT**.
3. The app takes a photo and sends **NEXT**.
4. They repeat until the full turn is done, 72 photos in all, and the turntable sends **END**.

A scan can be stopped and resumed partway. When it finishes, the app packs the photos into a single archive for photogrammetry software.

## A deliberately small protocol

The whole BLE interface is one service with two characteristics: one for commands from the phone, one for status from the turntable. Every message is a short text string, such as START or SHOOT.
