'use strict';
const assert = require('node:assert/strict');
const previews = require('../src/walkthrough-previews.json');

module.exports = async function checkPreview(page, video, capture) {
  const { text, durationSeconds } = capture.preview;
  const scenarioStart = capture.introSeconds + durationSeconds;
  assert.equal(text, previews[capture.topic]);
  assert.ok(durationSeconds > 0);
  assert.equal(capture.durationSeconds, scenarioStart + capture.secondsPerStep * capture.scenes.length);

  const button = page.locator('[data-video-preview]');
  const steps = page.locator('[data-video-step]');
  assert.match(await button.innerText(), /Walkthrough preview/i);
  const starts = await page.locator('[data-video-start]').evaluateAll(buttons => buttons.map(b => Number(b.dataset.videoStart)));
  assert.deepEqual(starts, [0, capture.introSeconds, ...capture.scenes.map((_, i) => scenarioStart + i * capture.secondsPerStep)]);
  await button.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(time => Math.abs(document.querySelector('video').currentTime - time) < .05, capture.introSeconds);
  assert.equal(await button.getAttribute('aria-current'), 'step');

  await video.evaluate(v => { v.textTracks[0].mode = 'hidden'; });
  const expected = [[0, capture.introSeconds, '[Intro music]'], [capture.introSeconds, scenarioStart, text]];
  for (const [i, scene] of capture.scenes.entries()) {
    const length = capture.secondsPerStep / scene.captions.length;
    scene.captions.forEach((caption, j) => {
      const start = scenarioStart + i * capture.secondsPerStep + j * length;
      expected.push([start, start + length, `Step ${i + 1}. ${caption}`]);
    });
  }
  await page.waitForFunction(count => document.querySelector('video').textTracks[0].cues?.length === count, expected.length);
  assert.deepEqual(await video.evaluate(v => Array.from(v.textTracks[0].cues, c => [c.startTime, c.endTime, c.text])), expected);

  // Play across both cuts to catch a preview that can only be reached by seeking.
  for (const [boundary, next] of [[capture.introSeconds, button], [scenarioStart, steps.first()]]) {
    await video.evaluate(async (v, time) => { v.currentTime = time - .20; await v.play(); }, boundary);
    await page.waitForFunction(time => document.querySelector('video').currentTime >= time + .10, boundary);
    await page.waitForFunction(time => document.querySelector('[data-video-start][aria-current="step"]')?.dataset.videoStart === String(time), boundary);
    assert.equal(await next.getAttribute('aria-current'), 'step');
    await video.evaluate(v => v.pause());
  }
  await page.locator('.scope-video-transcript summary').click();
  assert.ok((await page.locator('.scope-video-transcript').innerText()).includes(text), 'The transcript includes the complete spoken preview');
  await page.locator('.scope-video-transcript summary').click();
};
