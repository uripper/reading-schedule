set shell := ["zsh", "-uc"]

bartleby := "pnpm -C apps/bartleby run"
oblomov := "pnpm -C apps/oblomov run"

# Show available commands
default:
  @just --list

# Bartleby: daily development
dev:
  {{bartleby}} dev:desktop

web:
  {{bartleby}} dev:web

website:
  {{bartleby}} dev:website

windows:
  {{bartleby}} dev:windows

windows-hot:
  {{bartleby}} dev:windows:hot

# Bartleby: build
build:
  {{bartleby}} build:contracts
  {{bartleby}} build:desktop

build-web:
  {{bartleby}} build:web

build-website:
  {{bartleby}} build:website

dist:
  {{bartleby}} dist:desktop

# Bartleby: checks
lint:
  {{bartleby}} lint:desktop
  pnpm run lint:packages

typecheck:
  {{bartleby}} typecheck:contracts
  {{bartleby}} typecheck:desktop

typecov:
  {{bartleby}} typecov

typecov-strict:
  {{bartleby}} typecov:strict

test:
  {{bartleby}} test:desktop

verify:
  just lint
  just typecheck
  just test

# Bartleby: maintenance
sync:
  {{bartleby}} issues:sync

version VERSION:
  {{bartleby}} version:set -- {{VERSION}}

# Oblomov
oblomov:
  {{oblomov}} dev:frontend

oblomov-desktop:
  {{oblomov}} dev:desktop

oblomov-test:
  {{oblomov}} ci

# Suite
fix:
  pnpm run format:typescript

ci:
  pnpm run ci:local

ci-extended:
  pnpm run ci:local:extended

audit:
  pnpm run styleaudit

knip:
  pnpm run knip

knip-strict:
  pnpm run knip:strict

hooks:
  pnpm run hooks:install
