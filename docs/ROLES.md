# Roles are data

Position roles live in the database, not in code (migration `091_roles_catalogue.sql`).
An administrator manages them at **Settings → Roles** (`/settings/roles`, API `/roles`),
gated by the `admin.userRoles` capability. Every create and edit is audit-logged with
before/after.

## The catalogue

Each row of `roles` carries the semantics that used to be lists in `domain/roles.ts`:

| Column | Meaning |
|---|---|
| `code` | Stable identifier (`^[a-z][a-z0-9_]{1,59}$`), never changes after creation |
| `name_en` / `name_ar` | Display names; screens and the printed voucher read these |
| `is_system` | Seeded by migration 091; cannot be deactivated |
| `active` | Inactive roles are not assignable or offered, and stop counting for their holders |
| `all_sites` | Holders reach every factory (was `ALL_SITE_ROLES`: CFO, GM, Administrator) |
| `site_wide_view` | Holders see every document of factories they can access (was `SITE_WIDE_VIEW_ROLES`, plus Factory Manager, whom the view logic always treated as site-wide) |
| `top_approver` | Holders approve at the top of any chain (was `TOP_APPROVER_ROLES`: CFO, GM) |
| `admin_grant_only` | Only the Administrator (`users.delete`) may grant it; lower admins cannot |
| `signup_offered` | Shown on the sign-up form while its claim is free |
| `is_default` | The role a new account gets when none is named (at most one) |
| `claim_scope` | `none`, `global` (once company-wide), `factory` (once per factory) or `department` (once per department) |
| `sort_order` | Display order |

`role_capabilities` holds each role's **default capability bundle**. Enforcement still reads
`access_rules`: saving a role rewrites its generated `cap:<capability>:role:<code>` rules from
the bundle in the same transaction, so a new role is enforced immediately and manual rules on
the role are untouched. Per-person allow/deny overrides still apply on top.

The sixteen system roles are seeded by migration 091 with exactly the flags and bundles they
had in code, so upgrading changes nothing visible. Startup no longer seeds roles — re-seeding
would overwrite catalogue edits.

## Guardrails

- Managing roles takes `admin.userRoles`.
- Raising a role to `top_approver`, `all_sites` or `admin_grant_only` takes `users.delete`
  (the Administrator), so a lower admin cannot mint a role that outranks the grant rules.
- System roles cannot be deactivated. Custom roles are deactivated, never deleted, so
  history, claims and audit entries keep pointing at a real row.
- Role codes are validated by catalogue existence (foreign keys from `workflow_steps` and
  `access_rules` to `roles(code)`), not by an enumerated list.
- Claim uniqueness is shape-based (one claim per role globally / per factory / per
  department), so a claimed role created later is locked the same way.

## What code still names

`domain/roles.ts` keeps the system-role codes as named constants for checks that refer to a
specific role by meaning (for example the Administrator consuming the one-time setup code).
Any check that means "any role with this property" reads the flag or the bundle instead.
The capability catalogue in `domain/capabilities.ts` still records the seeded default holders
for documentation and equivalence tests; the live bundle is `role_capabilities`.
