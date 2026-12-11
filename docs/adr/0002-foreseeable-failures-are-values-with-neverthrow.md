# Foreseeable failures are returned as values, with neverthrow

Every failure the code can foresee is returned as a neverthrow `Result` instead of being thrown: a rejected token, a write that lost to a newer version, a network failure, a Project file that doesn't parse. Only bugs throw. We considered **plain exceptions**, which are lighter, but the types don't say what can fail, so the UI can't be sure it handles every case. We also considered a **hand-written `Result` type**, which avoids a dependency, but then we would own the helpers and the async variant. neverthrow wins because a module's whole failure surface shows in its return type, and the UI can match on it exhaustively with ts-pattern.

## Consequences

- The storage module, the YouTube module and the parsing of Project files return `Result` or `ResultAsync` for every foreseeable failure. The Edit rules are pure and return plain values unless a rule can really fail.
- An error value is `{ kind, cause? }`, with a SCREAMING_SNAKE_CASE `kind` and no `message`. The UI writes all text the user sees.
- Errors are built with the helpers of the `results/` module, the only place that imports neverthrow's `err` / `errAsync`. A Biome plugin enforces it.
- Callers check `isErr()` and return early. There are no `andThen` chains and no `safeTry`. Return types are inferred, not declared.
- Throwing third-party calls are wrapped only at the edges: GitHub's API, local storage, the YouTube player API, `JSON.parse`.
- The full rules are in [Code conventions § Errors](../architecture/code-conventions.md#errors).
