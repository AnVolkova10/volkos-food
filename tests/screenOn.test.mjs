import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keepScreenOn } from '../src/utils/screenOn.ts';

// A phone's browser: the page hides and shows, and the wake lock says yes, says no, or takes its time to answer.
function phone() {
  const callbacks = new Set();
  const asks = [];
  const waiting = [];
  const fake = {
    shown: true,
    refuse: false,
    slow: false,
    get asked() { return asks.length; },
    screen: {
      wakeLock: {
        request(type) {
          assert.equal(type, 'screen');
          const ask = { granted: false, lock: { released: false, async release() { ask.lock.released = true; } } };
          asks.push(ask);
          const answer = yes => {
            if (!yes) return Promise.reject(new DOMException('Refused', 'NotAllowedError'));
            ask.granted = true;
            return Promise.resolve(ask.lock);
          };
          if (!fake.slow) return answer(!fake.refuse);
          return new Promise((resolve, reject) => waiting.push(yes => answer(yes).then(resolve, reject)));
        },
      },
      visible: () => fake.shown,
      watch(callback) { callbacks.add(callback); return () => callbacks.delete(callback); },
    },
    // The browser lets go of every lock when the page hides, even one it is still answering, and then tells the page.
    hide() { fake.shown = false; asks.forEach(ask => { ask.lock.released = true; }); callbacks.forEach(callback => callback()); },
    show() { fake.shown = true; callbacks.forEach(callback => callback()); },
    answer(yes = true) { waiting.shift()(yes); },
    held: () => asks.filter(ask => ask.granted && !ask.lock.released).length,
    watching: () => callbacks.size,
  };
  return fake;
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('a recipe open keeps the screen on, and closing it lets go', async () => {
  const browser = phone();
  const close = keepScreenOn(browser.screen);
  await settle();
  assert.equal(browser.asked, 1);
  assert.equal(browser.held(), 1);
  assert.equal(browser.watching(), 1);
  close();
  await settle();
  assert.equal(browser.held(), 0, 'the screen goes dark as always again');
  assert.equal(browser.watching(), 0);
});

test('a browser without the wake lock: nothing happens', () => {
  const close = keepScreenOn({ visible: () => true, watch: () => { throw new Error('nothing to watch for'); } });
  assert.doesNotThrow(close);
});

test('the browser lets go while the page is hidden; coming back asks again', async () => {
  const browser = phone();
  const close = keepScreenOn(browser.screen);
  await settle();
  browser.hide();
  await settle();
  assert.equal(browser.asked, 1, 'nothing is asked while hidden');
  browser.show();
  await settle();
  assert.equal(browser.asked, 2);
  assert.equal(browser.held(), 1);
  browser.show();
  await settle();
  assert.equal(browser.asked, 2, 'while it holds one, it asks for no other');
  close();
});

test('a page that opens hidden asks when it shows', async () => {
  const browser = phone();
  browser.shown = false;
  const close = keepScreenOn(browser.screen);
  await settle();
  assert.equal(browser.asked, 0);
  browser.show();
  await settle();
  assert.equal(browser.held(), 1);
  close();
});

test('a no, as with battery saver, is quiet and is not asked again until the page comes back', async () => {
  const browser = phone();
  browser.refuse = true;
  const close = keepScreenOn(browser.screen);
  await settle();
  await settle();
  assert.equal(browser.asked, 1);
  assert.equal(browser.held(), 0);
  browser.refuse = false;
  browser.hide();
  browser.show();
  await settle();
  assert.equal(browser.asked, 2);
  assert.equal(browser.held(), 1);
  close();
});

test('closing the recipe before the browser answers gives the late lock straight back', async () => {
  const browser = phone();
  browser.slow = true;
  const close = keepScreenOn(browser.screen);
  close();
  browser.answer();
  await settle();
  assert.equal(browser.asked, 1);
  assert.equal(browser.held(), 0);
});

test('a page that hides and comes back during an answer asks once more after it', async () => {
  const browser = phone();
  browser.slow = true;
  const close = keepScreenOn(browser.screen);
  browser.hide();
  browser.show();
  // The browser let go of that one while the page was hidden.
  browser.answer();
  await settle();
  assert.equal(browser.asked, 2);
  browser.answer();
  await settle();
  assert.equal(browser.held(), 1);

  browser.hide();
  browser.show();
  browser.answer(false);
  await settle();
  assert.equal(browser.asked, 3, 'one no does not start a loop');
  assert.equal(browser.held(), 0);
  close();
});
