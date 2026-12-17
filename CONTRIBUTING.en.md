# Contributing to NosLog

[한국어](CONTRIBUTING.md) | English | [日本語](CONTRIBUTING.ja.md)

NosLog is an unofficial records, rankings and archive service for NOSTALGIA. Bug fixes, data corrections, documentation improvements and small features are welcome. Everyone who takes part follows the [Code of Conduct](CODE_OF_CONDUCT.en.md). The Korean [CONTRIBUTING.md](CONTRIBUTING.md) is the original text.

## What we accept and what to discuss first

- Accepted: bug fixes, data corrections, documentation and translation improvements, small feature additions.
- Discuss in an issue first: new tokens, colors or motion that the [design guide](docs/design/README.md) does not have, changes that alter the meaning of existing records, adding or upgrading dependencies, and database schema changes.
- Not accepted: changes that upload or store audio files (MP3) outside the user's own browser.

Before adding new behavior or screen rules, read the [design guide](docs/design/README.md) and the [product rules](docs/design/product-rules.md). Both are written in Korean.

## Contribution terms

When you open a pull request, you are considered to agree to the following.

- You keep the copyright in what you submit.
- NosLog may use, modify and distribute what you submit, without limit of time or place and without payment. This permission cannot be withdrawn.
- If NosLog later chooses a license, it may distribute what you submit under that license too.
- Submit only what you wrote or have the right to submit.

## AI use

State in the body of an issue or pull request when an AI tool produced it. We accept only what the author has read and checked personally. Wording and code standards follow [AGENTS.md](AGENTS.md) and the [AI-tell check](docs/ai-check.md), both in Korean.

## How to contribute

1. Search the [issues](https://github.com/Anchovia/noslog/issues) for a duplicate. If there is none, open a new one with the matching form.
2. Branch from `dev` and make your change. Branch names and the pull request target follow [Branches and merging in the collaboration convention](docs/CONVENTION.md#브랜치와-병합).
3. Commit titles and the pull request template follow [Commits](docs/CONVENTION.md#커밋) and [Pull Request](docs/CONVENTION.md#pull-request).
4. Describe the checks you ran and the result of your screen check in the pull request. The check commands are in [Stack and commands in AGENTS.md](AGENTS.md#스택--명령).

## Milestones

A milestone is one release version (for example v3.1.0). A maintainer attaches it to issues and pull requests.

## Response

A maintainer replies to issues and pull requests as they are checked. We do not promise a response time. Do not post security vulnerabilities in a public issue. Report them with the method in [SECURITY.md](SECURITY.md).

## Questions and suggestions

Leave bugs, data errors and feature suggestions in the [issues](https://github.com/Anchovia/noslog/issues).
