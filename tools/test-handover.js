// Checks the move from the old address: the stub hands saves over in the link
// and the new site imports them without replacing anything already there.
// Run: node tools/test-handover.js
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const stub = fs.readFileSync(path.join(root, 'stub/index.html'), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const importSave = fs.readFileSync(path.join(root, 'app.js'), 'utf8').match(/function importSave\(\) \{[\s\S]*?\n\}\n/)[0];

function storage(entries) {
    const map = new Map(Object.entries(entries));
    return {
        get length() { return map.size; },
        key: (i) => [...map.keys()][i],
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v)),
        dump: () => Object.fromEntries(map),
    };
}

// Run the stub on the old origin and return the link it sends the player to.
function handOver(oldEntries) {
    const link = { href: '' };
    const location = { replace: (url) => { location.target = url; } };
    vm.runInNewContext(stub, { localStorage: storage(oldEntries), location, document: { getElementById: () => link } });
    assert.equal(link.href, location.target);
    return location.target;
}

// Run the new site's import for a link, against what is already stored there.
function arrive(target, newEntries) {
    const store = storage(newEntries);
    const location = { hash: new URL(target).hash, pathname: '/' };
    vm.runInNewContext(`${importSave}\nimportSave();`, { localStorage: store, location, history: { replaceState() {} } });
    return store.dump();
}

const day = (n) => JSON.stringify({ tiles: Array(16).fill({ word: `W${n}` }), scratchpad: [] });

// Saves arrive; other keys on the old origin stay behind.
let target = handOver({ 'wellconnected_2026-12-01': day(1), 'wellconnected_2026-12-02': day(2), other: 'x' });
assert.deepEqual(arrive(target, {}), { 'wellconnected_2026-12-01': day(1), 'wellconnected_2026-12-02': day(2) });

// Progress already made at the new address is never replaced.
assert.deepEqual(arrive(target, { 'wellconnected_2026-12-02': 'mine' }), {
    'wellconnected_2026-12-01': day(1),
    'wellconnected_2026-12-02': 'mine',
});

// Nothing saved: a plain link, nothing imported.
assert.equal(handOver({}), 'https://well-connected.boneski.dev/');

// Too much to carry: newest days go, the link stays under the limit.
const many = {};
for (let i = 1; i <= 400; i++) many[`wellconnected_2025-${String(Math.ceil(i / 28)).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`] = day(i).repeat(3);
target = handOver(many);
assert.ok(target.length < 300100, `link is ${target.length} chars`);
const kept = Object.keys(arrive(target, {})).sort();
assert.ok(kept.length > 0 && kept.length < Object.keys(many).length);
assert.equal(kept.at(-1), Object.keys(many).sort().at(-1), 'the newest day is kept');

// Crafted links change nothing.
for (const hash of ['#import=not-json', '#import=' + encodeURIComponent('{"evil":"x","wellconnected_x":"y"}'), '#other']) {
    assert.deepEqual(arrive(`https://well-connected.boneski.dev/${hash}`, {}), {});
}

console.log('handover: all checks passed');
