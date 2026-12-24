---
title: PCGKolect
tagline: A digital stethoscope that knows when a recording is good
summary: An open platform for collecting heart sounds. It judges each heartbeat while recording, on the device, so only usable data reaches the dataset.
category: embedded
status: active
date: 2026-09-05
featured: 1
cover: ./cover.jpg
coverAlt: PCGKolect prototype with its analog front end, RV1103, audio converter and ESP32-S3 wired together, and a small screen reading READY
logo: ./logo.png
repos:
  - { label: ESP32 firmware, url: https://github.com/cosmosapien200/PCGKolect }
  - { label: RV1103 firmware, url: https://github.com/cosmosapien200/PCGKolect_rk }
  - { label: models, url: https://github.com/cosmosapien200/PCGKolect_model }
  - { label: phone app, url: https://github.com/cosmosapien200/PCGKollect_app }
metrics:
  - { value: 1.65 ms, label: per inference on the RV1103 NPU (INT8) }
  - { value: '0.973', label: F1 for finding the first heart sound (S1) }
  - { value: 99.9%, label: frame agreement between the on-device and float models }
stack: [ESP32-S3, ESP-IDF, FreeRTOS, C, C++, RV1103, RKNN, PyTorch, Flutter]
---

## The problem

Heart-sound datasets are hard to build. A recording can look fine and still be useless because of movement, poor contact or background noise, and you usually find out long after the person has left. PCGKolect checks quality while the recording is happening.

It is a research instrument for collecting data, not a diagnostic device.

## How it works

1. **Sense.** A piezoelectric sensor picks up vibration from the chest wall. An MCP6002 analog front end conditions the signal and a PCM1803A ADC digitizes it.
2. **Stream.** An ESP32-S3 captures audio over I2S with DMA at 48 kHz. One producer fills a shared ring buffer that feeds USB audio for a PC and an 8 kHz framed stream for the RV1103.
3. **Judge.** On the RV1103, a small 1D U-Net runs on the NPU and labels every 20 ms as S1, systole, S2, diastole or noise. A Viterbi decoder turns those labels into heartbeats, each marked usable or rejected.
4. **Collect.** A phone app manages datasets, controls recording over BLE and transfers files over Wi-Fi with hash checks.

![The analog front end: an op-amp, resistors and a capacitor soldered to a narrow green board](./front-end.jpg)


Recording can start by itself after two seconds of usable beats, and keeps the audio from just before the trigger.

## Splitting the work between two chips

The ESP32-S3 handles audio timing and radios. The RV1103 handles the model and owns the recordings. They talk over a UART link that negotiates up to 4 Mbaud and falls back if it can't hold that speed. On the ESP32, audio and link tasks run on one core while Wi-Fi and BLE run on the other, so the radios can't starve the audio path.

![The RV1103 board beside a small screen that shows frames and bytes received from the ESP32-S3](./display.jpg)

## Results

Measured with 5-fold cross-validation on held-out PhysioNet recordings:

| Measure | First version | Current model |
|---|---|---|
| Usable or unusable 2 s window, AUC | 0.923 | 0.964 |
| Accept or reject a whole recording, AUC | 0.932 | 0.943 |
| Finding S1 / S2 onsets, F1 | n/a | 0.973 / 0.963 |

Replaying 15 held-out recordings through the full C++ firmware gave 507 of 507 beats and decisions identical to the Python reference.

## Where it stands

The hardware is still a breadboard prototype. Hardware, firmware and the data pipeline are all under active development. This is how it looked at the start, before the RV1103 and the soldered front end:

![The first build: an ESP32-S3, converter and loose analog parts on a breadboard, with the piezo sensor on its cable](./first-build.jpg)
