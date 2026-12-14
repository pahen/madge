import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import madge from 'madge-ts6';

const version = execFileSync('node_modules/.bin/tsc', ['--version'], {encoding: 'utf8'});
assert.equal(version.trim(), 'Version ' + process.argv[2]);
execFileSync('node_modules/.bin/tsc', ['--noEmit', '-p', 'tsconfig.json'], {stdio: 'inherit'});

const cli = resolve('node_modules/.bin/madge');
const tsConfig = resolve('tsconfig.json');
const entry = resolve('a.ts');
const expected = {'a.ts': ['b.ts'], 'b.ts': ['a.ts']};

// Aliases inherited without baseUrl must resolve relative to the config, even outside the project.
for (const cwd of [process.cwd(), resolve('..')]) {
	process.chdir(cwd);
	const graph = await madge(entry, {tsConfig});
	assert.deepEqual(graph.obj(), expected);
	assert.deepEqual(graph.circular(), [['a.ts', 'b.ts']]);

	const output = execFileSync(cli, [
		'--json', '--ts-config', tsConfig, entry
	], {encoding: 'utf8'});
	assert.deepEqual(JSON.parse(output), expected);
}
console.log(version.trim(), 'passed');
