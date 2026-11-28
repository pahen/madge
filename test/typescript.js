/* eslint-env mocha */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const madge = require('../lib/api');
const ts = require('typescript');
require('should');

describe('TypeScript', () => {
	const dir = __dirname + '/typescript';

	it('extracts module dependencies', (done) => {
		madge(dir + '/import.ts').then((res) => {
			res.obj().should.eql({
				'import.ts': ['require-x.tsx', 'require.ts'],
				'require.ts': ['export.ts'],
				'require-x.tsx': ['export-x.tsx', 'export.ts'],
				'export.ts': [],
				'export-x.tsx': []
			});
			done();
		}).catch(done);
	});

	it('reads paths from a custom tsConfig', (done) => {
		const tsConfig = {
			compilerOptions: {
				baseUrl: dir,
				moduleResolution: 'node',
				paths: {
					'@shortcut/*': ['custom-paths/subfolder/*'],
					'@shortcut2/*': ['custom-paths/subfolder2/*']
				}
			}
		};
		madge(dir + '/custom-paths/import.ts', {tsConfig: tsConfig}).then((res) => {
			res.obj().should.eql({
				'import.ts': ['subfolder/index.ts', 'subfolder/require.tsx'],
				'subfolder/index.ts': [],
				'subfolder/require.tsx': ['subfolder2/export.ts'],
				'subfolder2/export.ts': []
			});
			done();
		}).catch(done);
	});

	it('got tsConfig as a string, "extends" field is interpreted', (done) => {
		madge(dir + '/custom-paths/import.ts', {tsConfig: dir + '/with-config/tsconfig.json'}).then((res) => {
			res.config.tsConfig.should.eql({
				extends: './tsconfig.base.json',
				compilerOptions: {
					target: ts.ScriptTarget.ESNext,
					module: ts.ModuleKind.CommonJS,
					allowJs: true,
					configFilePath: undefined
				}
			});
			done();
		}).catch(done);
	});

	it('supports CJS modules when using mixedImports option', (done) => {
		madge(dir + '/mixed.ts', {detectiveOptions: {ts: {mixedImports: true}}}).then((res) => {
			res.obj().should.eql({
				'export-x.tsx': [],
				'export.ts': [],
				'mixed.ts': ['export-x.tsx', 'export.ts']
			});
			done();
		}).catch(done);
	});

	it('resolves relative baseUrl "." when tsConfig is a relative path', async () => {
		const tmpDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'madge-baseurl-'));
		try {
			const utilsDir = path.join(tmpDir, 'utils');
			await fs.promises.mkdir(utilsDir);
			await fs.promises.writeFile(path.join(tmpDir, 'tsconfig.json'), JSON.stringify({
				compilerOptions: {
					target: 'es2016',
					module: 'commonjs',
					baseUrl: '.'
				}
			}));
			await fs.promises.writeFile(path.join(utilsDir, 'toUpper.ts'), 'export const toUpper = (s: string) => s.toUpperCase();\n');
			await fs.promises.writeFile(path.join(utilsDir, 'index.ts'), 'export * from "./toUpper";\n');
			await fs.promises.writeFile(path.join(tmpDir, 'main.ts'), 'import { toUpper } from "utils";\nconsole.log(toUpper("madge"));\n');

			const relTsConfig = path.relative(process.cwd(), path.join(tmpDir, 'tsconfig.json'));
			const res = await madge(tmpDir, {
				tsConfig: relTsConfig,
				fileExtensions: ['ts']
			});
			res.warnings().skipped.should.eql([]);
			res.obj().should.eql({
				'main.ts': ['utils/index.ts'],
				'utils/index.ts': ['utils/toUpper.ts'],
				'utils/toUpper.ts': []
			});
		} finally {
			await fs.promises.rm(tmpDir, {recursive: true, force: true});
		}
	});
});
