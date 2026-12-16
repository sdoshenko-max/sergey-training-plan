// Run from the project root with Node. No packages or network access required.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const { views, photos, preview, supports, reverseArrow } = require("./movement.js");
const read = name => fs.readFileSync(name, "utf8").replace(/\r\n/g, "\n");
const exists = name => assert(fs.statSync(name).size > 0, name);
const iso = date => date.toISOString().slice(0, 10);
let clock = Date.parse("2026-12-16T09:00:00Z");
class TestClock extends Date {
  static now() { return clock; }
}
const ctx = vm.createContext({window:{}, Date:TestClock, Intl});
for (const name of ["plan-data.js", "session.js"]) vm.runInContext(read(name), ctx, {filename:name});
const days = Array.from(ctx.window.TRAINING_PLAN.workouts);
const {create, scheduleAt, restSeconds, formatTime} = ctx.window.WorkoutSession;
const week = new Date(clock);
let saved;
ctx.window.sessionStorage = {
  getItem() { return saved ?? null; },
  setItem(key, value) { saved = value; },
};
const load = () => create(days, week);
const empty = load();
assert.deepEqual(days.map(d => d.id), ["chest", "back", "shoulders", "arms", "core", "legs"]);
assert.deepEqual(days.map(d => d.exercises.length), [3,3,3,4,3,4]);
assert.deepEqual(days.map(empty.total), [9,8,8,9,6,10]);
assert.deepEqual(days.map(d => d.footballTime || ""), ["19:00","","","19:00","",""]);
assert(days.slice(0,5).every(d => !d.optional && d.time === "12:00"));
assert(days[5].optional && !days[5].time);
assert.equal(days[1].exercises[0].id, "kneeling-cable-pulldown");
assert.equal(days[3].exercises[0].id, "standing-dumbbell-curl");
assert.equal(days[3].exercises[3].id, "dumbbell-kickback");
const items = days.flatMap(d => d.exercises);
assert.equal(new Set(items.map(i => i.id)).size, 20);
assert.equal(new Set(items.filter(i => i.image).map(i => i.image)).size, 7);
assert.equal(items.filter(i => i.image).length, 17);
assert.equal(items.find(i => i.hold).id, "knee-side-plank");

let poses = 0;
for (const day of days) {
  exists(`assets/covers/${day.id}.webp`);
  for (const item of day.exercises) {
    const {id, image, rest, technique} = item;
    assert(supports(id) && preview(id).includes("<svg"),id);
    assert(item.cue && item.reps && item.sets && restSeconds[rest], id);
    assert(technique.length === 4 && technique.every(([title,text]) => title && text), id);
    if (!day.bodyweight) {
      exists(image);
      assert(item.equipment && item.imageAlt, id);
      const {center, pins = [], paths = []} = photos[id];
      // Limit to the smallest crop on mobile, allowing for the marker radius.
      for (const [x,y] of [...pins, ...paths.flatMap(p=>[p.slice(0,2),p.slice(4)])]) {
        assert(x > 22 && x < 878 && Math.abs(y-center*12) < 900/1.22/2 - 22, id);
      }
    } else assert(!image && !photos[id]);
    for (const side of id === "heel-taps" ? [false,true] : [false]) {
      for (let step = 0; step <= 100; step++) {
        const forward = views[id](id,step/100,side);
        const reverse = views[id](id,step/100,side,reverseArrow);
        assert.notEqual(reverse,forward,id);
        for (const svg of [forward,reverse]) {
          assert(svg.includes("<path") && !/NaN|undefined|Infinity/.test(svg), id);
          poses++;
        }
      }
    }
  }
}

// Independent weekday arithmetic at noon, plus local midnight in winter and summer.
for (let i = 0; i < 366; i++) {
  const noon = new Date(Date.UTC(2026,0,1+i,12));
  const day = noon.getUTCDay();
  const answer = scheduleAt(noon);
  assert.equal(answer.index, day ? day-1 : 0);
  assert.equal(answer.sunday, day === 0);
  noon.setUTCDate(noon.getUTCDate() + 1-day);
  assert.equal(answer.week, iso(noon));
}
for (const sunday of ["2026-12-19T22:00Z","2026-07-04T21:00Z"]) {
  const t = Date.parse(sunday);
  assert.equal(scheduleAt(new Date(t-1)).index, 5);
  assert(scheduleAt(new Date(t)).sunday);
  assert.equal(scheduleAt(new Date(t)).week, scheduleAt(new Date(t+86400000)).week);
}
assert.equal(formatTime(65),"1:05");

let marks = 0;
for (const base of [...days,days[4],days[5]]) {
  saved = null;
  let session = load();
  const light = marks >= 50;
  if (light) {
    session.switchLength(base);
    session = load();
    assert.equal(session.total(session.planFor(base)), base.id === "core" ? 3 : 5);
    assert(!session.planFor(base).exercises.some(i=>i.id === "dumbbell-romanian-deadlift"));
  }
  const day = session.planFor(base);
  for (const [i,item] of day.exercises.entries()) {
    for (let set = 1; set <= item.sets; set++) {
      assert.equal(session.resume(day),i);
      session.mark(day,item);
      session.switchLength(base);
      assert.equal(session.planFor(base), day);
      assert.equal(session.done(item),set);
      marks++;
      const restored = load();
      assert.equal(restored.completed(restored.planFor(base)),session.completed(day));
      if (session.next(day) < 0) {
        assert.equal(session.remaining(item),0);
        continue;
      }
      const seconds = restSeconds[item.rest];
      assert.equal(restored.remaining(item),seconds);
      assert.equal(restored.resume(restored.planFor(base)),i);
      clock += 2900;
      assert.equal(session.remaining(item),seconds-2);
      session.changeRest(item,15);
      assert.equal(load().remaining(item),seconds+13);
      // Simulate a suspended tab returning after the deadline.
      clock += (seconds+15)*1000;
      assert.equal(session.remaining(item),0);
      session.changeRest(item);
    }
    session.mark(day,item);
    assert.equal(session.done(item),item.sets);
  }
  assert.equal(session.resume(day),-1);
  assert.equal(session.completed(day),session.total(day));
  const last = day.exercises.at(-1);
  session.undo(last);
  assert.equal(load().resume(day),day.exercises.length-1);
  session.reset(day);
  session.undo(last);
  assert.equal(load().completed(day),0);
}
assert.equal(marks,58);
saved = "{bad";
const test = load();
const item = days[0].exercises[0];
test.mark(days[0],item);
test.changeRest(item);
assert.equal(load().remaining(item),0);
test.mark(days[1],days[1].exercises[0]);
test.reset(days[1]);
assert.equal(load().done(item),1);
assert.equal(create(days,new Date("2026-12-21T12:00Z")).done(item),0);
saved = JSON.stringify({...JSON.parse(saved),sets:{[item.id]:999},short:["unknown"]});
assert.equal(load().done(item),0);
Object.defineProperty(ctx.window, "sessionStorage", { get() { throw Error("disabled"); } });
const offline = load();
offline.mark(days[0],item);
assert.equal(offline.done(item),1);

const digest = file => crypto.createHash("sha256").update(read(file)).digest("hex").slice(0,10);
const index = read("index.html");
const stamped = index.replace(/([\w.-]+\.(?:js|css))\?v=[\w-]+/g,(_,name) => name+"?v="+digest(name));
if (process.argv.includes("--stamp") && stamped !== index) fs.writeFileSync("index.html",stamped);
assert.equal(read("index.html"),stamped,"Update the file hashes with node checks.cjs --stamp");
assert.deepEqual(Array.from(stamped.matchAll(/script src="([^"?]+)\?v=/g),m=>m[1]),
  ["plan-data.js","movement.js","session.js","app.js"]);
for (const [,path] of stamped.matchAll(/(?:src|href)="([^"?]+)(?:\?[^"]*)?"/g)) {
  if (!path.startsWith("#")) exists(path);
}
for (const [,path] of read("styles.css").matchAll(/url\("([^"]+)"\)/g)) exists(path);
const app = ["index.html","app.js","movement.js","plan-data.js","session.js","styles.css"].map(read).join("\n");
assert(!/deload|week-picker|week-select|13 недел|Скотта|preacher|overhead-cable|lever-lat|localStorage/.test(app));
console.log(`OK: 6 days, 20 exercises, 7 gym photos, ${poses} SVG frames, 366 dates + Kyiv midnights, ${marks} sets, recovery options, timers, storage, assets and hashes.`);
