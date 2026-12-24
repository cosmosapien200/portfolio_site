---
title: BeatTag
tagline: Recognizing a person by the sound of their heart
summary: Research on using heart sounds as a biometric. BeatTag verifies identity by comparing embeddings of heart-sound recordings.
category: ai
featured: 2
metrics:
  - { value: 1.17%, label: 'equal error rate, down from about 3.2%' }
  - { value: 98.24%, label: verification accuracy }
thumb: ./thumb.png
stack: [Machine learning, Signal processing, Embedding-based verification]
---

## The idea

A heartbeat is made by valves, muscle and chest anatomy that differ from person to person. BeatTag asks whether the resulting sound is distinctive enough to confirm who someone is.

## Approach

The system turns a heart-sound recording into an embedding, a compact numeric signature. To verify a person, it compares a new recording's embedding with the one they enrolled, and accepts the match only if the two are close enough.

## Results

The equal error rate is the point where false accepts and false rejects are equally likely, so lower is better. BeatTag reduced it from about 3.2% to 1.17%, with a verification accuracy of 98.24%.

The paper is under publication.
