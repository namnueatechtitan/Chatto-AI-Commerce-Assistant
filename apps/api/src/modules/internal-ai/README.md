# Internal AI Module

The local AI service calls these private Backend endpoints during an authorized
execution.

```txt
POST /internal/ai/local/authorize
POST /internal/ai/local/version
POST /internal/ai/local/snapshot
POST /internal/ai/local/query
```

The Backend checks the private service bearer token and compares the execution,
merchant, capability, owner fence and worker headers with current execution
authority. Each callback body is validated against its shared API schema. The
knowledge version is a decimal revision and every snapshot or SQL request
specifies the expected version. An edit that advances the revision invalidates
requests for the prior version.

Snapshots contain active, policy-eligible products, variants and FAQs for the
verified merchant. Prices are read live. SQL supports one bounded SELECT on
the logical catalog or FAQ relation. Backend code binds the merchant, validates
the parsed statement against an allowlist, and runs reconstructed SQL in a
read-only transaction. A price query includes recorded currency. Unknown or
mixed-currency prices and truncated results cannot establish a complete answer.
