# Security Policy

pathguard is MIT-licensed software that you run on your own machine. It
scans a local directory tree and, when Git is available, Git-tracked path
strings, then reports Windows and cross-platform unsafe path names. This
document describes the intended security boundary and how to report
problems. It is not a guarantee that the software is free of defects, and
the software is provided without warranty as stated in the LICENSE.

## Supported versions

The current release is 1.0.0. Security reports against this version are
accepted.

## Threat model

pathguard is a local path-hygiene scanner. It is not a registry client, a
secret vault, a Git hook installer, or a remote scanner.

- **Local inputs only.** The target is a directory you pass to
  `pathguard scan` or `--dir`, and optionally a UTF-8 path list passed to
  `--from-list`. When Git is used, pathguard runs `git ls-files` in that
  directory. It does not open network connections as part of the core
  scan path.
- **Report only.** pathguard never renames, moves, or deletes the files it
  scans. `--demo` may write fixtures into a temporary directory and must
  delete that directory afterwards.
- **No lingering artifacts.** Scanning an empty or missing directory must
  not leave new files behind, and must not surface a raw `ENOENT` stack as
  the only explanation.
- **Reserved names are not created.** Fixtures under `examples/bad-tree`
  and the equivalent `--demo` fixtures are path *strings*. pathguard does
  not create `CON`, `AUX`, `NUL`, or other reserved device files on disk.
- **What a pass means.** A passing scan means the inspected path set met
  the documented rules at that moment. It is not a proof that a project is
  portable, free of malware, or safe to extract onto every operating
  system.
- **No privileged install.** pathguard does not install certificates,
  drivers, or background services.

## Reporting a vulnerability

Please report security issues privately to ApexHive Labs at apexhive.hq@proton.me.

- Do not include live credentials or private repositories you are not
  allowed to share, if you can avoid it.
- Do not assume a public issue tracker exists for this package.
- Include the pathguard version (`pathguard --version`), the Node.js
  version, and enough context to reproduce the problem.

We will try to acknowledge reports and to fix confirmed issues in a
subsequent release of this source tree.
