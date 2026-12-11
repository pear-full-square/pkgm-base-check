# pkgm-base-check

The checks a package runs on itself: its code, the integrity of its mrepo side, and its own structure.

Every package carrying it gets four units from its dispatcher: `/test/code`,
`/test/mrepo` and `/test/package` in its `validate`, `/test/mrepo-in-situ`
in its `validate-in-situ`. Each package runs them on itself; what is not yet run in a package:
`pending`.

## Links

- [internal](internal/)
- [validate](validate/)
- [test](test/)

## Rules

The code rules:

- **Structure**: a method directory, `external/<name>/` or
  `internal/<name>/`, has its `index.js` and its `README.md`.
- **Imports**: a relative import stays inside its module; another of our
  modules is imported by its name, never into its files. A test may share
  another module's test helpers by name, `<module>/test/<file>`.
- **No transient references**: nothing points at the development
  repository's `docs/` or `steps/`.
- **A test page that says what is tested**: a module's `test/README.md`
  has a section a file of `test/` that declares tests, and in it each
  test by its name, nothing else (`internal/tests`).

The mrepo side:

- **Structure**: every leaf of `mrepo/` has a valid `.layer.json`, with its
  mode and description; no README inside a layer; a file in a folder
  without a `.layer.json` contributes to a layer another package defines;
  a file in a runtime topic's folder (`mrepo/runtime/<folder>/`, but
  `hooks/`) is a laid record (its topic a string, its offset null, its
  value's type in `headers.valueType`, a value), and no package lays the
  identity (`mrepo/runtime/identity/`, made at deploy); the packages are
  listed by name.
- **Protocol**: every action its `protocol.js` configures has its
  function, and the other way round; each has its description and URIs.
  Every action is a documented method: the function mounted is the one
  `external/<action>/` of a carried module exports, and its README states
  its signature, what it returns, its errors, and its arguments where the
  config names any.
- **Carried**: no third-party module is carried that its record does not
  name, each at its recorded version; an omitted one is only its stub.
- **In situ**: the package is in the mrepo's packages manifest, its bundle
  there is the one the manifest names, and the layers it brings or
  contributes to exist.

The package itself:

- **Files**: its README, its LICENSE, its `package.json`, the folder its
  test report goes in; no pin asked for, an old one left alone.
- **Two layouts**: split, the generic tests in `test/generic/` and its
  own in `test/specific/`; or mixed, each in `test/` itself.
- **Sets**: `validate`, `validate-in-situ` and `full`, the generic tests
  in the sets they belong to; split, its own named in none, found in
  `test/specific/`.
- **A folder for every test**: each test, the generic ones too, a folder
  with its `run.js` and README.
- **Its own tests**: at least one, always; their names are the
  package's, never a generic test's. Where nothing is specific to the
  package, a dummy that says so, an explicit decision. A package with a
  `deploy.js` (it provides `deploy`) has one named `deployed`, deployed
  in an install of its own.

## Tests

- `brittle-bare test/*.test.js` (Bare installed): packages, modules and test pages written for it, well formed and broken; the patterns and their how-tos; each test by its name in [test/](test/).
