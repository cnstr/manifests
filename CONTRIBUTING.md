# Contributing

## Add a repository

Create `configs/index-list/<slug>.yaml`:

```yaml
ranking: 3
slug: example
uri: https://repo.example.com
```

Then open a pull request. A check validates every file, and merging to `main`
publishes the lists.

| Field | Required | Value |
| --- | --- | --- |
| `uri` | yes | Address people add to their package manager |
| `slug` | yes | Unique ID using letters, numbers, `.`, `_` and `-` |
| `ranking` | yes | `1` (highest) to `4` (lowest). Use `3` for new repositories |
| `aliases` | no | List of other names the repository is known by |
| `suite` | no | APT suite, for repositories that aren't flat |
| `component` | no | APT component. Needs `suite` and `binary` |
| `binary` | no | APT architecture, such as `iphoneos-arm64` |
| `bootstrap` | no | `true` if the repository ships with a jailbreak |

Quote values that are only numbers, such as `slug: "1337"`.

[`procursus.yaml`](configs/index-list/procursus.yaml) is an example that uses a
suite.

## Flag a piracy repository

Add an empty file named after the host to `configs/piracy-list`, such as
`configs/piracy-list/repo.example.com`. Explain why in the pull request.

## Check your changes

This is optional, since the pull request runs the same check. With Node.js 24
and pnpm:

```sh
pnpm install
pnpm build
```
