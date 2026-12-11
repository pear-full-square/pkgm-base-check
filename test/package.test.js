// The package check on packages written here: well formed ones, and one
// that breaks each rule.
import test from 'brittle'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'bare-fs'
import { join, dirname } from 'bare-path'
import { tmpdir } from 'bare-os'
import { checkOwn, provides, ownTests, testFolders, specific, folderOf } from '../index.js'

function write (dir, files) { for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), typeof t === 'string' ? t : JSON.stringify(t)) } }
const within = async (files, fn) => { const d = mkdtempSync(join(tmpdir(), 'package-')); try { write(d, files); return await fn(d) } finally { rmSync(d, { recursive: true, force: true }) } }
const details = async d => (await checkOwn(d)).map(p => p.detail).sort()

// a generic test's folder, and one of the package's own
const generic = name => ({ [`test/${name}/run.js`]: '', [`test/${name}/README.md`]: `# ${name}\n` })
const unit = name => ({ ...generic(name), [`test/${name}/${name}.test.js`]: '' })
const sets = (own = [], modules = true) => ({
  'test/validate.json': { description: 'On its own.', tests: [...own, 'info', 'code', 'mrepo', 'package'] },
  'test/validate-in-situ.json': { description: 'Where it is deployed.', tests: ['info-in-situ', 'mrepo-in-situ'] },
  'test/full.json': { description: 'Every test.', tests: [...own, 'info', 'code', 'mrepo', 'package', ...(modules ? ['modules'] : [])] },
  ...Object.assign({}, ...['info', 'code', 'mrepo', 'package', 'modules', 'info-in-situ', 'mrepo-in-situ'].map(generic))
})
const base = {
  'README.md': '# p\n',
  'test-reports/README.md': '# test-reports/\n',
  LICENSE: 'MIT\n',
  'package.json': { name: 'p', description: 'Package: p.', license: 'MIT', type: 'module', main: 'main.js', modules: ['org/m'] },
  'modules/org/m/package.json': { name: 'm' }
}
// Split: the generic tests in test/generic/, the sets naming them only;
// its own in test/specific/, named in no set.
const split = (own = []) => ({
  'test/validate.json': { description: 'On its own.', tests: ['info', 'code', 'mrepo', 'package'] },
  'test/validate-in-situ.json': { description: 'Where it is deployed.', tests: ['info-in-situ', 'mrepo-in-situ'] },
  'test/full.json': { description: 'Every test.', tests: ['info', 'code', 'mrepo', 'package', 'modules'] },
  ...Object.assign({}, ...['info', 'code', 'mrepo', 'package', 'modules', 'info-in-situ', 'mrepo-in-situ'].map(n => ({ [`test/generic/${n}/run.js`]: '', [`test/generic/${n}/README.md`]: `# ${n}\n` }))),
  ...Object.assign({}, ...own.map(n => ({ [`test/specific/${n}/run.js`]: '', [`test/specific/${n}/README.md`]: `# ${n}\n`, [`test/specific/${n}/${n}.test.js`]: '' })))
})
const PROTOCOL = 'export const protocols = { p: { actions: { a: {} } }, q: { actions: {} } }\nexport const actions = {}\n'

test('a package well formed: a folder for every test, a test of its own, whatever its name: none', async (t) => {
  await within({ ...base, 'protocol.js': PROTOCOL, ...sets(['anything']), ...unit('anything') }, async d => {
    t.alike(await provides(d), { template: false, docs: false, protocols: ['p', 'q'], run: false, deploy: false, hooks: false, list: false, modules: true }, 'what it provides, read from its files')
    t.alike(testFolders(d), ['anything', 'code', 'info', 'info-in-situ', 'modules', 'mrepo', 'mrepo-in-situ', 'package'], 'its test folders, the generic ones among them')
    t.alike(ownTests(d), ['anything'], 'its tests of its own: the name is the package\'s')
    t.alike(await details(d), [])
  })
})

test('a test of its own that runs where the package is deployed, <name>-in-situ: in the in-situ set, not the others', async (t) => {
  const files = { ...base, 'protocol.js': PROTOCOL, ...sets(['anything']), ...unit('anything'), ...unit('health-in-situ') }
  await within(files, async d => {
    t.alike(await details(d), ['test/health-in-situ: not in the validate-in-situ set'], 'not in the in-situ set: said; not asked for in validate and full')
  })
  files['test/validate-in-situ.json'] = { description: 'Where it is deployed.', tests: ['health-in-situ', 'info-in-situ', 'mrepo-in-situ'] }
  await within(files, async d => { t.alike(await details(d), [], 'in the in-situ set: none') })
})

test('it tests what it provides: protocols, a program, hooks, a list, and no test of its own', async (t) => {
  await within({ ...base, 'protocol.js': PROTOCOL, ...sets() }, async d => {
    t.alike(await details(d), ['it provides the p protocol, the q protocol: no test of its own'], 'protocols untested: said, each named')
  })
  await within({ ...base, 'run.js': '', 'mrepo/runtime/hooks/boot.haicc': 'a/b', 'mrepo/packages/.layer.json': { packages: ['org/p'] }, ...sets() }, async d => {
    t.alike(await details(d), ['it provides a program (run.js), hooks, an mrepo of its own (its list of packages): no test of its own'], 'what it brings named')
  })
  await within({ ...base, 'protocol.js': 'export const protocols = (', ...sets(['x']), ...unit('x') }, async d => {
    t.alike(await details(d), ['protocol.js: could not be loaded, its protocols unknown'], 'a protocol.js that does not load: said, not passed over')
  })
})

test('a package that unpacks itself (deploy.js): it provides deploy, a deployed test of its own asked for', async (t) => {
  await within({ ...base, 'deploy.js': '', ...sets() }, async d => {
    t.is((await provides(d)).deploy, true, 'deploy.js: it provides deploy')
    t.alike(await details(d), ['it provides deploy (deploy.js): no deployed test of its own (test/deployed/), deployed in an install of its own', 'it provides deploy (deploy.js): no test of its own'], 'no test of its own: the deployed test asked for, and what it brings named')
  })
  await within({ ...base, 'deploy.js': '', ...sets(['x']), ...unit('x') }, async d => {
    t.alike(await details(d), ['it provides deploy (deploy.js): no deployed test of its own (test/deployed/), deployed in an install of its own'], 'a test of its own, not deployed: the deployed test asked for')
  })
  await within({ ...base, 'deploy.js': '', ...sets(['deployed']), ...unit('deployed') }, async d => {
    t.alike(await details(d), [], 'its deployed test: none')
  })
  await within({ ...base, 'run.js': '', ...sets(['x']), ...unit('x') }, async d => {
    t.alike(await details(d), [], 'no deploy.js: no deployed test asked for')
  })
})

test('every test has its folder: a generic test named in a set without one', async (t) => {
  const files = { ...base, ...sets(['x']), ...unit('x') }
  delete files['test/code/run.js']; delete files['test/code/README.md']
  delete files['test/info/README.md']
  await within(files, async d => {
    t.alike(await details(d), ['test/info: no README.md', 'the code test: no folder (test/code/)'], 'no folder: said once, whatever the sets naming it; a folder without its README')
  })
})

test('every package has a test of its own: where nothing is specific, a dummy that says so', async (t) => {
  const docs = { ...base, 'package.json': { name: 'd', description: 'Docs package: d.', license: 'MIT', type: 'module', docs: true, modules: ['org/m'], template: { commit: 'b'.repeat(40) } } }
  await within({ ...docs, ...sets() }, async d => {
    t.alike(await details(d), ['no test of its own: what is specific to the package, or a dummy that says nothing is (an explicit decision)'], 'a package that provides nothing and says nothing: asked')
  })
  await within({ ...docs, ...sets(['none']), ...unit('none') }, async d => {
    t.alike(await details(d), [], 'with its dummy, a test of its own like any other: none')
  })
})

test('the template itself: no test of its own asked, its folder documenting one left alone', async (t) => {
  await within({ ...base, 'package.json': { name: 'base-docs-package', description: 'Docs package: the template.', license: 'MIT', type: 'module', docs: true, modules: ['org/m'] }, ...sets(), 'test/name/README.md': '# name\n' }, async d => {
    t.alike(await details(d), [])
  })
})

test('a package that breaks each: its files, its sets, a test that is not a unit', async (t) => {
  await within({
    'package.json': { name: 'p', type: 'commonjs' },
    'run.js': '',
    'modules/org/m/package.json': { name: 'm' },
    'test/validate.json': { tests: ['info', 'code', 'gone', 'lone'] },
    'test/full.json': { description: 'Every test.', tests: 'all' },
    'test/lone/notes.txt': 'x',
    ...generic('info'),
    ...generic('code')
  }, async d => {
    t.alike(await details(d), [
      'LICENSE: not there',
      'README.md: not there',
      'package.json: modules, the list of our modules it starts from',
      'package.json: no description',
      'package.json: no license',
      'package.json: type commonjs (module)',
      'test-reports/: not there, or without its README.md',
      'test/full.json: tests, a list of names',
      'test/lone: no README.md',
      'test/lone: no run.js',
      'test/lone: no test file (*.test.js)',
      'test/lone: not in the full set',
      'test/validate-in-situ.json: not there',
      'test/validate.json: mrepo is not in it',
      'test/validate.json: no description',
      'test/validate.json: package is not in it',
      'the gone test: no folder (test/gone/)'
    ].sort())
  })
})

test('full holds modules where modules are carried', async (t) => {
  await within({ ...base, ...sets(['x'], false), ...unit('x') }, async d => {
    t.alike(await details(d), ['test/full.json: modules is not in it'])
  })
})

test('its principal modules: a list of those it carries, each the one package it is implemented for', async (t) => {
  const pj = principal => ({ 'package.json': { ...base['package.json'], principal } })
  await within({ ...base, ...pj(['org/m']), ...sets(['x']), ...unit('x') }, async d => t.alike(await details(d), [], 'one it carries'))
  await within({ ...base, ...pj(['org/other']), ...sets(['x']), ...unit('x') }, async d => t.alike(await details(d), ['package.json: principal org/other: not a module it carries (modules/org/other)'], 'one it does not carry: said'))
  await within({ ...base, ...pj('org/m'), ...sets(['x']), ...unit('x') }, async d => t.alike(await details(d), ['package.json: principal, a list of <org>/<module>, the modules it is the principal of'], 'not a list: said'))
})

test('no pin asked: package.json\'s template, an old one left alone or none, none', async (t) => {
  await within({ ...base, ...sets(['x']), ...unit('x') }, async d => t.alike(await details(d), [], 'none: none'))
  const pinned = { 'package.json': { ...base['package.json'], template: { repository: 'haiccing/base-docs-package', commit: 'a'.repeat(40) } } }
  await within({ ...base, ...pinned, ...sets(['x']), ...unit('x') }, async d => t.alike(await details(d), [], 'an old pin: none, harmless'))
})

test('both layouts: split, the generic tests in test/generic/, its own in test/specific/ named in no set; mixed as before', async (t) => {
  await within({ ...base, 'protocol.js': PROTOCOL, ...split(['own', 'health-in-situ']) }, async d => {
    t.alike(testFolders(d), ['code', 'health-in-situ', 'info', 'info-in-situ', 'modules', 'mrepo', 'mrepo-in-situ', 'own', 'package'], 'its test folders, both of the split\'s')
    t.alike([ownTests(d), specific(d)], [['health-in-situ', 'own'], ['health-in-situ', 'own']], 'its own: test/specific/\'s')
    t.is(folderOf(d, 'own'), join(d, 'test', 'specific', 'own'), 'its own test\'s folder, in test/specific/')
    t.is(folderOf(d, 'code'), join(d, 'test', 'generic', 'code'), 'a generic test\'s, in test/generic/')
    t.alike(await details(d), [], 'split: none, its own named in no set')
  })
  await within({ ...base, 'protocol.js': PROTOCOL, ...split() }, async d => {
    t.alike(await details(d), ['it provides the p protocol, the q protocol: no test of its own'], 'split, nothing in test/specific/: no test of its own, said')
  })
  const broken = { ...base, ...split(['own']) }
  delete broken['test/specific/own/README.md']; delete broken['test/specific/own/own.test.js']; delete broken['test/generic/code/run.js']
  await within(broken, async d => {
    t.alike(await details(d), ['test/generic/code: no run.js', 'test/specific/own: no README.md', 'test/specific/own: no test file (*.test.js)'], 'split, a folder without its run.js, its README, its test file: said where it is')
  })
  const named = { ...base, ...split(['own']) }
  named['test/validate.json'] = { description: 'On its own.', tests: ['own', 'info', 'code', 'mrepo'] }
  await within(named, async d => {
    t.alike(await details(d), ['test/validate.json: package is not in it'], 'split, a set naming its own: its folder found, the generic ones still asked for')
  })
  await within({ ...base, ...sets(['x']), ...unit('x') }, async d => t.alike(await details(d), [], 'mixed, as before: none'))
})

test('split: a missing folder said where the layout puts it; a test of its own under a generic test\'s name refused', async (t) => {
  const gone = { ...base, ...split(['own']) }
  delete gone['test/generic/code/run.js']; delete gone['test/generic/code/README.md']
  gone['test/validate.json'] = { description: 'On its own.', tests: ['info', 'code', 'mrepo', 'package', 'later'] }
  await within(gone, async d => {
    t.alike(await details(d), ['the code test: no folder (test/generic/code/)', 'the later test: no folder (test/specific/later/)'], 'a generic test in test/generic/, another in test/specific/')
  })
  await within({ ...base, ...split(['own', 'info']) }, async d => {
    t.alike(await details(d), ['test/specific/info: a generic test\'s name, not its own'], 'its own named info: refused')
  })
})
