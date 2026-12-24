---
title: quickDisplay
tagline: An LED display driver, written from the datasheet
summary: I wanted to know what writing a driver feels like, so I read the MAX7219 datasheet and bit-banged its three-wire serial interface on an ESP32. It ended up as a small live readout for my PC.
category: embedded
status: completed
date: 2024-11-27
cover: ./cover.jpg
coverAlt: Red LED matrix display beside its ESP32 board, showing the time
repos:
  - { label: quickDisplay, url: https://github.com/cosmosapien200/quickDisplay }
stack: [C, ESP32, ESP-IDF, FreeRTOS, MAX7219, MQTT, Node.js]
---

## The driver

There are good libraries for the MAX7219. I skipped them on purpose, because the point was to go from a datasheet to lit LEDs myself.

The chip takes 16-bit words over three wires: chip select, clock and data. The high byte picks a register and the low byte is its value. My driver toggles the GPIO pins directly instead of using the ESP32's SPI hardware:

```c
void write_word(short int word){
    bool clk=false; // clk inactive state
    for(int i=15;i>=0;i--){
        gpio_set_level(MAX7219_config.pins.data,(word>>i) & 1);
        gpio_set_level(MAX7219_config.pins.clk,!clk);
        gpio_set_level(MAX7219_config.pins.clk,clk);
    }
}
```

Everything else is built on that function: waking the chip up, setting brightness, drawing rows across chained modules, and scrolling text.

## What I used it for

It sat next to my PC as a readout. Small scripts sent it live numbers, such as CPU frequency and GPU usage, which helps when you are playing with Linux power management and want to see what a setting really does. It was also a quick way to confirm RAM speed, because sometimes XMP just doesn't turn on.

Text, brightness and a buzzer are controlled over MQTT through a small Node.js backend, so any program that can send a message can use the display. With nothing to show, it tells the time.
