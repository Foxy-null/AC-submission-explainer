import assert from 'node:assert/strict';
import { defaultTemplate, readTemplate, saveTemplate } from '../src/template.mjs';

// Chromium reports capacity limits and write-rate limits as different errors.
function storageArea(byteLimit) {
	const data = {};
	return {
		get: async () => ({ ...data }),
		remove: async (key) => { delete data[key]; },
		set: async ({ promptTemplate }) => {
			const bytes = Buffer.byteLength('promptTemplate' + JSON.stringify(promptTemplate));
			if (bytes > byteLimit) throw new Error('Resource::kQuotaBytesPerItem quota exceeded');
			data.promptTemplate = promptTemplate;
		}
	};
}

const sync = storageArea(8192);
const local = storageArea(10 * 1024 * 1024);
globalThis.chrome = { storage: { local, sync } };
Object.defineProperty(globalThis, 'navigator', {
	value: { locks: { request: (_name, callback) => callback() } }
});

assert.equal((await readTemplate()).text, defaultTemplate);
const exactLimit = 'a'.repeat(8192 - Buffer.byteLength('promptTemplate""'));
assert.equal(await saveTemplate(exactLimit), 'sync');
const oversized = exactLimit + 'あ';
assert.equal(await saveTemplate(oversized), 'local');
assert.deepEqual(await readTemplate(), { text: oversized, area: 'local' });
assert.equal((await sync.get()).promptTemplate, exactLimit);
assert.equal(await saveTemplate('短い文'), 'sync');
assert.deepEqual(await local.get(), {});
assert.deepEqual(await readTemplate(), { text: '短い文', area: 'sync' });

sync.set = async () => { throw new Error('MAX_WRITE_OPERATIONS_PER_MINUTE quota exceeded'); };
await assert.rejects(saveTemplate('未保存の文'), /MAX_WRITE_OPERATIONS/);
assert.deepEqual(await local.get(), {});
assert.equal((await readTemplate()).text, '短い文');
