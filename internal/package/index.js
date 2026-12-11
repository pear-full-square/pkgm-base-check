// package: a package against the structure it is to have: its files, its
// test sets, its tests, and the tests of its own it must have by what it
// provides (README.md beside it). Each -> [{ check, detail }].
import { readFileSync, readdirSync, statSync, existsSync } from 'bare-fs'
import { join, relative, sep } from 'bare-path'
import { pathToFileURL } from 'bare-url'

// The generic tests, every package's, a folder each, the same in every
// package: in test/generic/ (split, the builder's generic layer), or in test/
// itself beside its own (mixed, the package template's).
export const GENERIC = ['info', 'code', 'mrepo', 'package', 'modules', 'info-in-situ', 'mrepo-in-situ']
// The sets every package has, and the generic tests each holds.
export const SETS = {
  validate: ['info', 'code', 'mrepo', 'package'],
  'validate-in-situ': ['info-in-situ', 'mrepo-in-situ'],
  full: ['info', 'code', 'mrepo', 'package']
}

// The package template, dormant, merging into the builder: asked for no
// test of its own.
export const TEMPLATE = 'base-docs-package'

const json = f => JSON.parse(readFileSync(f, 'utf8'))
const dirs = d => existsSync(d) ? readdirSync(d).sort().filter(n => statSync(join(d, n)).isDirectory()) : []

// What a package provides, read from its files: the protocols of its
// protocol.js (null: it could not be loaded), a program (run.js), its
// unpacking (deploy.js: deploy), hooks, an mrepo of its own (a list of
// packages); whether it is the package template, or a documentation
// package.
export async function provides (pkg) {
  const pj = existsSync(join(pkg, 'package.json')) ? json(join(pkg, 'package.json')) : {}
  let protocols = []
  if (existsSync(join(pkg, 'protocol.js'))) {
    // catch: a protocol.js that does not load: its protocols unknown here (the mrepo check says why)
    try { protocols = Object.keys((await import(pathToFileURL(join(pkg, 'protocol.js')).href)).protocols ?? {}).sort() } catch { protocols = null }
  }
  return {
    template: pj.name === TEMPLATE,
    docs: pj.docs === true,
    protocols,
    run: existsSync(join(pkg, 'run.js')),
    deploy: existsSync(join(pkg, 'deploy.js')),
    hooks: existsSync(join(pkg, 'mrepo', 'runtime', 'hooks')),
    list: existsSync(join(pkg, 'mrepo', 'packages', '.layer.json')),
    modules: dirs(join(pkg, 'modules')).some(n => n !== 'node_modules')
  }
}

// Its test folders, both layouts accepted: split, the generic ones in
// test/generic/ and its own in test/specific/ (those two names the
// layout's), or mixed, each in test/ itself; by name. Those of its own:
// test/specific/'s, and the mixed ones that are not a generic test's. A
// test's folder, where it is (folderOf).
const LAYOUT = ['generic', 'specific']
const mixed = pkg => dirs(join(pkg, 'test')).filter(n => !LAYOUT.includes(n))
export const specific = pkg => dirs(join(pkg, 'test', 'specific'))
export const testFolders = pkg => [...new Set([...mixed(pkg), ...dirs(join(pkg, 'test', 'generic')), ...specific(pkg)])].sort()
export const ownTests = pkg => [...new Set([...mixed(pkg).filter(n => !GENERIC.includes(n)), ...specific(pkg)])].sort()
const split = pkg => LAYOUT.some(l => existsSync(join(pkg, 'test', l)))
export function folderOf (pkg, name) {
  const at = [join(pkg, 'test', 'specific', name), join(pkg, 'test', 'generic', name)].find(d => existsSync(d) && statSync(d).isDirectory())
  return at && !mixed(pkg).includes(name) ? at : join(pkg, 'test', name)
}

// Its files: a README and a LICENSE; the folder its test report goes in;
// its package.json's description, license and type; the modules it starts
// from, a list. No pin asked for: an old one, package.json's template, left
// alone until its package's next task.
export function checkFiles (pkg) {
  const out = []
  const at = detail => out.push({ check: 'package', detail })
  for (const f of ['README.md', 'LICENSE', 'package.json']) if (!existsSync(join(pkg, f))) at(`${f}: not there`)
  // where its test report goes (the report itself is its pre-release's)
  if (!existsSync(join(pkg, 'test-reports', 'README.md'))) at('test-reports/: not there, or without its README.md')
  if (!existsSync(join(pkg, 'package.json'))) return out
  let pj = null
  try { pj = json(join(pkg, 'package.json')) } catch (err) { at(`package.json: ${err.message}`); return out }
  if (!pj.description) at('package.json: no description')
  if (!pj.license) at('package.json: no license')
  if (pj.type !== 'module') at(`package.json: type ${pj.type} (module)`)
  if (!Array.isArray(pj.modules)) at('package.json: modules, the list of our modules it starts from')
  // the modules it is the principal of (the one package each is
  // implemented for, its tests the change's: base-docs-package, "The
  // rules"), each one it carries
  if (pj.principal !== undefined) {
    if (!Array.isArray(pj.principal)) at('package.json: principal, a list of <org>/<module>, the modules it is the principal of')
    else for (const m of pj.principal) if (typeof m !== 'string' || !/^[a-z0-9-]+\/[a-z0-9-]+$/.test(m) || !existsSync(join(pkg, 'modules', m))) at(`package.json: principal ${m}: not a module it carries (modules/${m})`)
  }
  return out
}

// Its sets: validate, validate-in-situ and full, each a description and
// its tests by name; every test named has its folder (folderOf), the
// generic ones too; the generic ones in the sets they belong to (full:
// modules too, where it carries modules). Both layouts alike: split, the
// sets name the generic ones only, its own found in test/specific/; a
// missing folder said where the layout puts it.
export function checkSets (pkg, what) {
  const out = []
  const at = detail => out.push({ check: 'package', detail })
  const folders = testFolders(pkg)
  const missing = new Set() // a test without its folder: said once, whatever the sets naming it
  for (const [name, generic] of Object.entries(SETS)) {
    const file = join(pkg, 'test', `${name}.json`)
    if (!existsSync(file)) { at(`test/${name}.json: not there`); continue }
    let set = null
    try { set = json(file) } catch (err) { at(`test/${name}.json: ${err.message}`); continue }
    if (!set.description) at(`test/${name}.json: no description`)
    if (!Array.isArray(set.tests)) { at(`test/${name}.json: tests, a list of names`); continue }
    for (const t of set.tests) if (!folders.includes(t)) missing.add(t)
    const wanted = name === 'full' && what.modules ? [...generic, 'modules'] : generic
    for (const g of wanted) if (!set.tests.includes(g)) at(`test/${name}.json: ${g} is not in it`)
  }
  const place = t => split(pkg) ? `test/${GENERIC.includes(t) ? 'generic' : 'specific'}/${t}/` : `test/${t}/`
  for (const t of [...missing].sort()) at(`the ${t} test: no folder (${place(t)})`)
  return out
}

// Its tests: each a folder with its run.js and its README, the generic
// ones too; one of its own also with a test file, and, mixed, named in
// validate and in full (one that runs where the package is deployed, named
// <name>-in-situ: in validate-in-situ instead); split, in test/specific/,
// named in no set, the dispatcher finding it there, never under a generic
// test's name. And at least one test of its own: what is specific to the
// package tested there; where nothing is, a dummy that says so, running
// nothing (0 of 0): an explicit decision, written for the package, never
// part of the template. A package that unpacks itself (deploy.js) has a
// deployed test of its own, test/deployed/: deployed in an install of its
// own, its deploy test. The template itself is asked for none: its folder
// documenting one is left alone.
export function checkTests (pkg, what) {
  const out = []
  const at = detail => out.push({ check: 'package', detail })
  const own = what.template ? [] : ownTests(pkg)
  // catch: a set that does not read names no tests (said where the sets are checked)
  const inSet = name => { try { return json(join(pkg, 'test', `${name}.json`)).tests ?? [] } catch { return [] } }
  const where = t => relative(pkg, folderOf(pkg, t)).split(sep).join('/')
  for (const t of [...testFolders(pkg).filter(n => GENERIC.includes(n)), ...own]) {
    const dir = folderOf(pkg, t)
    if (!existsSync(join(dir, 'run.js'))) at(`${where(t)}: no run.js`)
    if (!existsSync(join(dir, 'README.md'))) at(`${where(t)}: no README.md`)
  }
  const found = specific(pkg)
  for (const t of found.filter(n => GENERIC.includes(n))) at(`test/specific/${t}: a generic test's name, not its own`)
  for (const t of own) {
    if (!readdirSync(folderOf(pkg, t)).some(n => n.endsWith('.test.js'))) at(`${where(t)}: no test file (*.test.js)`)
    if (found.includes(t)) continue
    // (one that runs where the package is deployed, <name>-in-situ: in the
    // in-situ set; the others where the package is built)
    for (const s of t.endsWith('-in-situ') ? ['validate-in-situ'] : ['validate', 'full']) if (!inSet(s).includes(t)) at(`${where(t)}: not in the ${s} set`)
  }
  if (what.protocols === null) at('protocol.js: could not be loaded, its protocols unknown')
  if (what.deploy && !what.template && !own.includes('deployed')) at('it provides deploy (deploy.js): no deployed test of its own (test/deployed/), deployed in an install of its own')
  if (what.template || own.length) return out
  const brings = [...(what.protocols ?? []).map(p => `the ${p} protocol`), what.run && 'a program (run.js)', what.deploy && 'deploy (deploy.js)', what.hooks && 'hooks', what.list && 'an mrepo of its own (its list of packages)'].filter(Boolean)
  at(brings.length
    ? `it provides ${brings.join(', ')}: no test of its own`
    : 'no test of its own: what is specific to the package, or a dummy that says nothing is (an explicit decision)')
  return out
}

// All of it.
export async function checkOwn (pkg) {
  const what = await provides(pkg)
  return [...checkFiles(pkg), ...checkSets(pkg, what), ...checkTests(pkg, what)]
}
