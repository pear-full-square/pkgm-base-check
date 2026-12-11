# package

Checks a package against the structure it is to have, and that it tests what it provides.

A package that provides something and has no test of its own for it does
not pass: the reminder comes from the check, not from memory.

## Signature

- `checkOwn(pkg)`: all of it; asynchronous.
- `provides(pkg)`: what the package provides, read from its files;
  asynchronous, its `protocol.js` is imported.
- `checkFiles(pkg)`: its README, its LICENSE, its `package.json`.
- `checkSets(pkg, what)`: its test sets.
- `checkTests(pkg, what)`: its tests of its own.

`pkg` is the package's folder; `what` is what `provides` returned.

## Returns

`[{ check, detail }]`, `check` always `package`; none expected.

`provides` returns `{ template, docs, protocols, run, deploy, hooks, list, modules }`:
`protocols` the names its `protocol.js` configures (`null` when it could
not be loaded), the others whether it is the package template, a
documentation package, has a
`run.js`, has a `deploy.js` (it provides `deploy`, unpacking itself),
brings hooks, lists the packages of an mrepo of its own, and carries
modules of ours.

## Rules

- **Files**: `README.md`, `LICENSE`, `package.json` with its
  `description`, `license`, `type` `module` and `modules`, a list; the
  folder `test-reports/` with its README, where its test report goes.
- **No pin**: `package.json`'s `template` asked of none; an old one left
  alone, dropped at its package's next task.
- **Two layouts, both accepted**: split, the generic tests in
  `test/generic/<name>/` and its own in `test/specific/<name>/`; mixed,
  each in `test/<name>/`.
- **Sets**: `validate`, `validate-in-situ` and `full`, each with a
  description and its tests by name. `validate` and `full` hold `info`,
  `code`, `mrepo` and `package`; `full` also `modules` where modules are
  carried; `validate-in-situ` holds `info-in-situ` and `mrepo-in-situ`.
- **Every test has its folder**: each test a set names, the generic ones
  too, with its `run.js` and its `README.md`; a missing one said where
  the layout puts it (split, `test/generic/<name>/` or
  `test/specific/<name>/`).
- **A test of its own** also has a `*.test.js`; mixed, it is named in
  `validate` and in `full`; split, in no set, found in `test/specific/`.
  Its name is the package's own, never a generic test's.
- **A `deployed` test, for a package that unpacks itself**: a package
  with a `deploy.js` provides `deploy`, and has a test of its own named
  `deployed` (`test/deployed/`), deployed in an install of its own: its
  deploy test.
- **A test of its own, always**: at least one. What is specific to the
  package is tested there. Where nothing is, a dummy says so: a test that
  runs nothing, reported as 0 of 0, its README giving the reason. It is
  an explicit decision, written for the package, never part of the
  template.
- **The template itself** is asked for no test of its own.

## Also exported

- `GENERIC`: the names of the generic tests.
- `SETS`: the sets every package has, with the generic tests of each.
- `testFolders(pkg)`: its test folders, both layouts, by name.
- `ownTests(pkg)`: those of its own: `test/specific/`'s, and the mixed
  ones that are not a generic test's.
- `specific(pkg)`: those in `test/specific/`.
- `folderOf(pkg, name)`: a test's folder, where it is.
- `TEMPLATE`: the package template's name.
