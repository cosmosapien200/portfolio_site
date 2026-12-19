---
title: quickDisplay
tagline: A desk clock that any program can write to
summary: An ESP32 LED matrix clock on Wi-Fi. It tells the time, and shows text or sounds a buzzer when another application asks it to over MQTT.
category: embedded
status: completed
date: 2024-11-27
cover: ./cover.jpg
coverAlt: The LED matrix clock showing the time in red beside its ESP32 board
repos:
  - { label: quickDisplay, url: https://github.com/cosmosapien200/quickDisplay }
stack: [ESP32, ESP-IDF, FreeRTOS, MAX7219, MQTT, Node.js]
---

## What it does

By default it is a clock. Over MQTT, a small self-hosted backend can change the brightness, scroll a message or ring the buzzer. That makes it easy to connect a CPU temperature monitor, a home automation system or anything else that can publish a message.

## Why I built it

Mostly to learn. I wrote the MAX7219 display driver from the datasheet instead of using an existing library. It was the first time I had done that.

## Still to do

Alarms in the backend, a web interface, and a light sensor for automatic brightness.
