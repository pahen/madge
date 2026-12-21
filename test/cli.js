/* eslint-env mocha */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFile} = require('child_process');
const {promisify} = require('util');

require('should');

const execFileAsync = promisify(execFile);

describe('CLI', () => {
	it('loads configuration from --config file', async () => {
		const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'madge-cli-test-'));
		const configPath = path.join(tmpDir, 'custom-madge.json');

		try {
			await fs.promises.writeFile(
				configPath,
				JSON.stringify({
					includeNpm: true
				})
			);

			const {stdout} = await execFileAsync(
				process.execPath,
				[
					path.resolve(__dirname, '../bin/cli.js'),
					'--config',
					configPath,
					'--json',
					path.join(__dirname, 'cjs/npm.js')
				],
				{encoding: 'utf8'}
			);

			JSON.parse(stdout).should.eql({
				'normal/d.js': [],
				'npm.js': ['node_modules/a.js', 'normal/d.js']
			});
		} finally {
			await fs.promises.rm(tmpDir, {recursive: true, force: true});
		}
	});
});
