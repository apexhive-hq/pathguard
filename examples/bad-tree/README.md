# Bad tree

This folder holds a *path-string* fixture, not live Windows reserved device
files.

`unsafe-paths.txt` lists relative paths that are unsafe on Windows: reserved
names such as `CON.txt`, illegal characters, trailing dots or spaces,
an over-long path, and a same-directory case conflict (`docs/File.txt` vs
`docs/file.txt`).

pathguard never creates `CON`, `AUX`, `NUL`, or other reserved device files
on disk. Scan this fixture with:

```
pathguard scan --from-list ./examples/bad-tree/unsafe-paths.txt
```

`keep-me.txt` is an ordinary safe file so the folder is a real directory tree.
