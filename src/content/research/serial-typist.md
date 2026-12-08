---
title: "Serial Typist"
name: serial_typist
section: builds
order: 1
sort: 2026.04
status: done
dates: "Apr – May 2026"
summary: "A phone camera above the keyboard and a keystroke logger, fused to work out which finger pressed each key: 84.8% per keystroke and 97% hand-level on 66 hand-labelled presses."
readouts:
  - value: "84.8%"
    label: "per-event finger assignment (97% hand-level)"
    scaleMax: 100
links:
  repo: https://github.com/skape007-ult/serial_typist
demos:
  - typist
---

## Why I built it

For about half a year I had been a consistent user of the typing site monkeytype.com, and I noticed that, even with daily practice, my speed was starting to plateau. I had been typing with two fingers. So I looked more closely at how I pressed each key and moved to using every finger for its own keys, which sent my speed into a nosedive.

![Monkeytype chart of words per minute over time: a steady run at about 110 words per minute, a sharp fall to about 65, then a slow climb back to about 100.](../../assets/figures/typist-monkeytype-wpm.png)

*The fall is where I started to practise touch typing.*

After analysing some other biomechanical movements, I thought a pipeline that fused my key presses with a video recording could give a deeper analysis of how I type. This project came out of that: a program that watches my typing through a video feed and a keystroke log, and emails me a coaching note when each session ends.

## How it works

The project is split into six phases, one Python file per stage.

1. **Capture.** A phone mounted above the keyboard streams video. The capture script logs key presses, keeps a 2-second buffer before the first one and keeps recording until 2 seconds after the last.
2. **Landmarks.** MediaPipe Hands marks the approximate position of each fingertip in every frame.
3. **Fusion.** Each key press is matched to the finger that made it. This was the most iterative part, and the one with the most failures.
4. **A daemon.** A long-running process captures keystrokes, manages session boundaries and runs the whole pipeline when a session ends. Two commands cover daily use: `typist begin --record` and `typist end`.
5. **Analysis.** Timing, key pairs, finger workload, and behaviour: every backspace is traced back to the character it deleted, which over a session gives a ranked list of the key pairs that cause errors.
6. **A coaching note by email.** It compares a session with earlier ones, flags a change only when it is more than 5% and has recurred across three or more sessions, and builds drills for the slowest key pairs from a list of about 350 common English words.

I chose not to use an LLM for the feedback, to avoid depending on an API and to prefer predictability over hallucinated optimism.

## Four attempts at finding the finger

- **v1, Z-velocity.** The first idea was to pick the finger with the highest downward velocity at the moment of the key press. It failed: MediaPipe's depth values belong to the hand more than to a single finger, so the results were very noisy, and from a top-down camera at about 50 frames per second a change in depth is hard to catch at all.
- **v2, position.** Left hand to the left half of the keyboard, right hand to the right, then the fingertip closest to the learned location of the key. This reached 84.8% per key press and 97% for the hand, measured against presses I labelled by hand. The mistakes were mostly between adjacent fingers, or where many fingers crowd a small area of the keyboard.
- **v2.1, motion.** Track motion over a 7-frame window around the press and flag the fastest finger: 58% (as measured at the time; not reproducible from current session files). For fast home-row typing the hypothesis is backwards. The finger that presses the key moves the least, because it is already the closest.
- **v2.2, wrist-relative coordinates.** The wrist should be a stable anatomical reference and so reduce sensitivity to hand drift: 80.3%. In practice the wrist landmarks jitter more than expected.

One finding along the way: backspace was being assigned wrongly, because I press it with my right ring finger and not the right pinky that touch typing prescribes. The fusion was fixed to model what I actually do, and the feedback layer points the habit out as non-optimal.

The ceiling has a simple cause. The rig resolves about 27 pixels per centimetre. A home-row press is about 5 mm deep, which is about 13 pixels of finger descent, and MediaPipe's jitter is several pixels: a signal-to-noise ratio of roughly 2 to 1. Going past 84.8% would need a classifier trained per user and much more labelled data than 66 presses. The analyses I wanted are aggregates (the same-finger penalty, timing by finger relationship, finger workload), and those average out adjacent-finger errors.

## Results

- Finger assignment is correct for 56 of 66 hand-labelled key presses (84.8%), and the hand for 64 of 66 (97%).
- In the recorded session below, key pairs typed with the same finger take a median 191.8 ms, against 119.5 ms for pairs that switch hands: 1.6 times slower.
- Backspace was pressed 15 times in that session, 11 of them with the right ring finger.

## Limitations

- The 84.8% is per key press on a labelled set of 66 presses. A larger labelled set could move it and its confidence interval; that has not been tested yet.
- The rig is sensitive to framing. The fusion stretches and shifts a standard keyboard layout until it lines up with where the fingertips land. On the labelled session the keys end up, on average, 5.6% of the keyboard's width away from where that map puts them; on other sessions, when only one hand is in frame or the phone has moved slightly, the miss is 12.7% to 15.1%.
- It is macOS-specific (launchd and the Accessibility permission) and single-user: the fusion learns where one person's fingertips land for each key.
- The daemon logs every keystroke during an active session, in any application. Sessions start only on an explicit `typist begin`.
