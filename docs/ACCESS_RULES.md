# Access rules

One rule decides every check in Flow. A rule is:

| Part | What it names | Where it comes from |
| --- | --- | --- |
| Subject | a person, a role, a department, a factory, or everyone | `access_rules.subject_kind` |
| Action | a verb the product performs | `src/domain/rules/actions.ts`, the closed catalog |
| Resource | a factory, a department, a document type, a paper, a field, a report, a screen, a route between factories, or nothing in particular | `access_rules.resource_kind` |
| Condition | the paper's own values, the time, the person's own attributes | `access_rules.condition` (JSON) |
| Effect | allow or deny | `access_rules.effect` |

Nothing gets through without a rule. When no rule allows an action the answer is no, and the
evaluation says that no rule allowed it rather than guessing.

The tables and the rules themselves are created by migration `066_access_rules.sql`. The evaluator
is `src/domain/rules/evaluate.ts`. The reader is `RuleRepository`.

## The one order

Every evaluation, in the API, the print sheet, the export and the automation engine, uses this
sequence and nothing else. It is `compareRules` in `src/domain/rules/rule.ts`, and
`test/unit/rules-model.test.ts` tests each line of it.

1. **Subject.** A rule on a person beats a rule on a role; a role beats a department; a department
   beats a factory; a factory beats a rule on everyone.
2. **Condition.** A rule with a condition beats a rule without one, and more conditions beat fewer.
3. **Resource.** The narrower resource wins: field, then paper, then document type, then route, then
   department, then factory, then a rule that names no resource.
4. **Action.** A rule naming the action beats a rule that covers every action.
5. **Effect.** At equal specificity a deny beats an allow.
6. **Priority, then code.** Two rules that are otherwise equal always resolve the same way, so the
   outcome never depends on the order rows happen to come back in.

The first rule in that order decides. Two consequences worth stating because they are easy to get
wrong:

- A person rule without a condition beats a role rule with one. The person is the more specific
  subject, so the person's rule is read first.
- A conditional allow beats an unconditional deny at the same level. If the condition is met the
  allow decides; if it is not met the rule is not in play at all and the deny decides.

## Actions

`ACTIONS` in `src/domain/rules/actions.ts` is the whole list. It is built from three places so it
cannot drift:

- every capability the product already checked, keeping its key (`documents.pay`, `admin.access`);
- every paper right the access screen grants (`papers.create`, `papers.receive`, `papers.print`,
  `papers.send`);
- the actions this engine adds: `documents.view`, `documents.edit`, `documents.viewField`,
  `documents.editField`, `documents.viewAmount`, `documents.viewPerson`,
  `documents.downloadAttachment`, `automation.read`, `automation.write`, `access.rules.view`,
  `access.rules.manage` and `factory.access`.

A rule may also name `*`, which covers every action on the resource it names. A rule that names an
action the catalog does not know is refused when it is written.

## Field-level control

A field is a resource, not a special case. "May see the amount, may not edit it" is two rules:

```
(person, documents.viewAmount, resource = field:amount, allow)
(person, documents.editField,  resource = field:amount, deny)
```

`documents.viewField` and `documents.editField` name the field in `resource_name`; the amount has
its own action (`documents.viewAmount`) because an amount is the field people most often may not
see. A field a person may not see is not returned to them at all: the rule is read where the payload
is built, so the key is absent from the API response, the print sheet, the CSV export and the
automation payload, not blanked out. Hiding it in the screen only would leave the value reachable.

Every one of those questions carries the paper, not only its ids: a field rule may hold a condition
on the amount, the status, the stage or the writer, and a condition cannot be read without the
paper's own values. Left out, a conditional deny would never match and the field would leak.

A paper that left something out says so, by name: the detail and the list row carry `fieldsLeftOut`,
the same list an automation run records for the body it sent (`dropped_fields`, the run page's
"left out" column). A reader sees that a field was withheld instead of finding a paper that quietly
looks shorter than it is.

A field a person may not set is refused wherever a value is written - a draft, an edit, a submit
that would carry the field forward, and an inbound integration payload written as that account -
and the refusal names the field and the rule (`The field 'cost' cannot be set by this account`).
An edit is asked about only for the fields it changes, so a rule about a field does not block an
edit that never touched it.

## Factory and department scope

Scope is a resource, so a rule can say "this role, this action, only papers from their own
department" without the code growing a case for it:

- `factory` names one factory; `ownFactories` means the factories the person is assigned to;
- `department` names one department; `ownDepartment` means the person's own department;
- `route` names a factory and the factory a paper is sent to.

A scoped rule never applies to a request that names no resource. That is what keeps a grant for one
factory from answering "yes" to a question about the whole company.

## Time, delegation and expiry

A rule may carry `expires_at`, and it stops applying at that instant, not at the end of the day. A
delegated authority is a rule on the delegate that carries the delegator's scope and the delegation's
end: the delegate inherits what was delegated and nothing else, and the rule ends when the delegation
does. `test/unit/rules-model.test.ts` tests the boundary to the millisecond, and
`test/integration/rules-equivalence.test.ts` tests that an expired rule no longer decides.

## Why: every evaluation is explainable

`evaluateRules` returns the decision together with every rule that matched, most specific first, with
the deciding one marked, and separately the rules that matched but had expired. `explainDecision`
turns that into the rows the why panel shows, and `refusalOf` returns the code of the rule that
refused the person, or `no-matching-rule` when nothing allowed the action.

The rows carry codes, kinds and conditions, not prose: the words are the web app's translation files,
so the panel reads the same in English and in Arabic.

## What the migration wrote, and what proves it

`066_access_rules.sql` writes the checks the product makes today as rules, so behaviour is identical
the day the engine lands:

- one rule per position role that holds a capability, and one rule on everyone for a capability every
  signed-in account holds, both from the capability catalog;
- every per-person allow and deny set on the access screen, with its factory, department and expiry;
- every paper right granted on the access screen;
- the factory each account is assigned to, as a rule of its own (`factory.access`), so factory scope
  is a resource like any other.

The database keeps them true: `flow_refresh_person_rules(uid)` rewrites one account's generated
rules from those three tables, and a trigger on each of them runs it inside the transaction that
changed the grant. A rule written on the rules screen is `origin = 'manual'` and survives every
rewrite.

`test/integration/rules-equivalence.test.ts` is the proof. It boots a real installation with the
demo configuration and asserts, one case at a time, that the rules decide exactly what the check they
replace decided:

- every position role against every capability, at no factory and at each factory;
- every seeded account with its own roles, factories and grants;
- ten shapes of per-person override, including a global allow with a factory deny, a global deny with
  a factory allow, and an override that has already expired;
- every paper right, factory by factory and route by route;
- factory scope and department scope;
- that a rule stops applying when it expires, and that an account's rules follow the account.

### The one check that was ambiguous

`can(p, 'departments.viewSpecific')` read whichever override row the database returned first when an
account held grants for several departments, so it had no single meaning. The rules model makes it a
per-department question, and the equivalence test compares `visibleDepartmentIds` with the rules
department by department instead. No code calls the old form, and a test keeps it that way.

## A hard deny

A hard deny is a rule nobody can be allowed around. It is checked before the documented order, so a
rule on the person cannot buy past it (`hard_deny`, migration 068). It is for the few things that
must never be allowed: a cost field, another department's papers, an export without a named
permission. The why panel shows it as its own kind of row, so a person can see which of their rules
cannot be overridden.

## Where this stands

- Stage a: the model, the migration that wrote today's behaviour as rules, the equivalence test.
- Stage b, in place: the principal carries its rules, and every capability check, paper right,
  factory and department scope decision reads them - one implementation, no second system. Field
  control reaches the paper payload and the print sheet: a hidden field and a hidden amount are
  absent, not blanked. A refusal carries the rule that refused it and, when no rule allowed the
  action, says exactly that. The hard deny is in the model, enforced and tested.
- Stage b, still to do: the CSV export and the automation body do not yet read field rules, and the
  service-level refusals that are not capability checks (segregation of duties, step authority) keep
  their own messages.
- Stage c, in place: the rules screen (`/settings/rules`) with the rule editor, a hard deny shown as its
  own kind of row, the why panel that answers in order for one person and one paper (and says in words
  when no rule allowed the action), who-can-do-what for a person and for a paper, and the change log
  with who changed which rule and when. Reading needs `access.rules.view`, writing `access.rules.manage`;
  both are rules themselves, written by migration 069.
- The CSV export and the automation body now read the field rules: a list row carries no amount the
  reader may not see, and an outbound automation body carries only the fields the person who caused
  the event may see (`automationBody`).

### What the screen does

- The condition builder: what to read (the amount, the type, the department, the factory, the status,
  the stage, who created it, the person's role, department or factory, the time), the comparison, the
  value, several terms joined by all/any. The why panel prints the condition that put a rule in play.
- Expiry on the rule, set in the editor, which is what the Expires column reads.
- The list opens on the rules a person can act on; the rules the access screen writes sit behind a
  toggle that says how many there are and where they come from.
- A hard deny is its own kind of row, in the danger tone, sorted above the ordinary denies.
- Editing a rule written from the access screen is refused on purpose: those are changed on the access
  screen, and the rules screen says so.

## What is deliberately not a rule

`account-communication-service.ts` chooses announcement recipients from a role list. It was
considered for the engine and left as it is: an announcement's recipients are a send list, not a
permission - nobody is allowed or refused anything by it - and putting a send list under the
engine would make every visibility rule start deciding who receives a notice. If a rule is ever
wanted over announcements, it belongs on the sending action, not on the recipient query.

## Adding a capability

A capability is three things written in one act: the catalog entry in `capabilities.ts`, its verb in
`domain/rules/actions.ts`, and its rules in the same migration that adds it. Skip the third and the
capability is silently dead - the engine reads `access_rules` and nothing else, so the capability is
refused to everyone, including the roles that hold it, and the refusal says "no matching rule", which
reads like the person did something wrong.

Two things enforce it. The database: `access_actions` holds the catalog, a deferred constraint trigger
refuses to commit a capability with no rule (so the migration fails and names the capability), and a
trigger refuses any rule that names an action the catalog does not know. The server: on boot it
compares the catalog with the rules in both directions and refuses to start when they disagree,
naming what is missing or unknown.

## Two traps worth knowing

A BEFORE trigger that returns `NULL` cancels the row it was fired for, silently. The first version
of the rule check was a BEFORE INSERT trigger that ended `RETURN NULL`, and it dropped every rule
insert in the installation with no error and no log; a test that counted rules caught it. A BEFORE
trigger returns `NEW`. An AFTER trigger returns `NULL`.

A capability held by nobody on purpose still needs a rule. Without one, refusing it says "no
matching rule", which reads like the person did something wrong. `documents.editAfterSubmit` is the
one capability nobody holds by default: it carries a generated deny for everyone whose note says it
is a controlled exception granted to one person on the access screen.
