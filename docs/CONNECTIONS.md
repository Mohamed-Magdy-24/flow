# Connections

An integration in Flow is a connection: one person's account at a system outside Flow, used on that
person's behalf. This file states the rule, what it changes on screen, and what an administrator can and
cannot see. It is written for the people who will use it, in English and in Arabic.

## The rule

1. **A connection belongs to a person.** The account that creates it owns it, its endpoints and its
   tokens, and its secret is theirs. Two accountants with two ETA accounts have two connections, both
   called ETA if they like.
2. **Sharing is explicit.** An owner shares with one named person, one role, or one factory, and can take
   the share back. Nothing is shared by default, and there is no installation-wide connection standing in
   for everybody.
3. **A connection shows up only where it can be used.** The screen, the menu entry and the button on a
   paper appear when the person has a connection: their own, or one shared with them. No connection and no
   right to make one means no entry at all. The one exception is the person who may connect an account:
   they see the entry with an invitation to connect, because otherwise there is no way to start.
4. **The secret is never readable.** It is sealed in the database and opened only on the server, at the
   moment of a call. An administrator can see that a connection exists, who owns it and whether it is
   healthy. They cannot read or use its secret, and they cannot read a paper's data through it.
5. **Papers are not personal.** Whatever a connection produced belongs to the company. When a person
   leaves, their connections are revoked; the papers they created stay, and the audit trail still says
   whose connection produced what.
6. **Every use is written down.** Who used the connection, whose connection it was, for what, and how it
   ended. That is the line an auditor asks for when two accountants have two ETA accounts.

## Before and after, in the person's words

**English.** Before I connect anything, there is no Integrations entry in my menu and no send button on a
paper: nothing to click, nothing greyed out. If I am allowed to connect an account, I see "My connections"
with one invitation to connect my own. After I connect, my connection is listed as mine, with its address,
its sealed secret, its token, its health and the people I shared it with. On a paper I can open, a "Send
through a connection" button appears, and it names the connection it will use. If somebody shared theirs
with me, I see it under "Shared with me" with their name on it, and on the paper I see whose account the
paper will travel on before I send it.

**العربية.** قبل أن أربط أي شيء، لا يوجد بند «اتصالاتي» في القائمة ولا زر إرسال على الورقة: لا شيء
للضغط، ولا زر معطّل. وإذا كان لي حق ربط حساب، أرى «اتصالاتي» وفيها دعوة واحدة لربط حسابي. بعد الربط يظهر
اتصالي باسمي، ومعه عنوانه وسره المختوم ورمزه وحالته ومن شاركته معهم. وعلى أي ورقة أستطيع فتحها يظهر زر
«إرسال من خلال اتصال» ويقول أي اتصال سيُستخدم. وإذا شارك أحدهم اتصاله معي أجده تحت «مشترك معي» باسمه،
وأرى على الورقة حساب من ستسافر عليه قبل أن أرسل.

## What changed in the code

- Migration `084_integration_connections.sql`: an owner on every connection, endpoint and token; the
  `integration_shares` table; revocation with a reason; health; and the actor, owner and share on every
  call. A code is unique for one person instead of for the installation.
- `application/integration-service.ts`: ownership checks on every change, sharing and its revocation, the
  owner's health probe, revocation that stops tokens and waiting calls, and the use log.
- `interfaces/http/routes/integration-routes.ts`: the connection routes, the owner's test, the shares and
  the revoke route.
- `account-lifecycle-service.ts`: suspending or deleting an account revokes the connections it owns, in the
  same transaction, with the reason `account_suspended` or `account_deleted`.
- `document-read-service.ts` and `document-routes.ts`: a paper carries the connections its reader can send
  it through, and `POST /documents/:id/integrations/:integrationId/send` sends it.
- Web: "My connections" replaces the installation-wide Integrations screen, the menu entry and the page
  follow the same rule as the API, and the send action on a paper names whose account it will use.

## The link to a system of record

A connection can carry a source and a push rule, so a paper that reaches a status the person chose is
written to the other system and the code it answers with comes back onto the paper.

- Migration `087_nav_link.sql`: `push_document` as a mapping kind, with the trigger status, the reference
  field, the source, the record set, the field the code comes back in and the update verb; the
  `document_reference_values` table, one row per paper and field; `document_system_events`; and the
  status list a paper passed through.
- A reference field is declared on the document type (`reference: true`) and lives beside the paper, never
  inside the payload an approver read. The same code twice is written once; a different code for a field
  that already has one is refused.
- `application/paper-push-service.ts` queues the papers a rule names, sends them through the source,
  retries with backoff, gives up into a dead letter and replays. A revoked connection is skipped.
- `application/odata-source-service.ts` reads a page, creates a record and updates one; every write checks
  the connection's current owner on the server.
- Web: the field role in the document type editor, the source and push-rule cards on the connection, the
  code and the waiting state on the paper, and what the system did on the paper's timeline.
- Navision is the only source of the serial. When a code lands on a paper, every dependent paper
  raised from it (spawn or subflow, recursively) that declares the same reference field carries the
  same code in the same transaction; a dependent paper born after the parent was numbered inherits
  it at birth. The accountant therefore enters the work once: Flow pushes the paper, Navision
  numbers it, the code echoes back onto the parent and its dependents, and a later push updates the
  Navision record it already created instead of posting a second one. A dependent paper already
  carrying a different code refuses the write rather than being renumbered.
- Paper-flow visibility follows paper permission. The linked-papers tree requires opening the
  paper itself, and each linked paper appears only to someone allowed that paper — granted its
  type, holding a stage on it, a manager's view of its factory, or administering document types.
  Someone granted only the CDV sees the CDV flow, not the dependent paper; grant the second paper
  and its flow appears too. The cycle itself is defined by the administrator; users follow it.

## Reason codes

| Code | Where it appears | What it means |
| --- | --- | --- |
| `owner_revoked` | `integrations.revoked_reason` | The owner stopped their own connection. |
| `admin_revoked` | `integrations.revoked_reason` | An administrator stopped somebody else's connection. |
| `account_suspended` | `integrations.revoked_reason` | The owner's account was suspended. |
| `account_deleted` | `integrations.revoked_reason` | The owner's account was deleted. |
| `connection_revoked` | `integration_calls.error` | A call stopped because its connection is revoked. |
| `share_revoked` | `integration_calls.error` | A call stopped because the share it travelled on was revoked. |
| `token_revoked` | webhook refusal `fields.reason` | The token itself was revoked; the connection still stands. |
| `connection_disabled` | webhook refusal `fields.reason` | The connection is turned off. |

## Factory-bound connections are personal links

Factories are data, created and staffed by administrators: creating a factory needs
`admin.factories`, adding people and assigning factories needs `admin.userRoles` /
`admin.access`, and every grant is held to the factories the administrator themselves
reach. Any number of factories, with any codes, works the same way; no factory is named
in product code.

A connection bound to a factory (`integrations.site_id`) is one person's own link to
that factory's external company — for NAV, their own NAV user for that factory's NAV
company. (Example only: a person assigned to two factories links one connection for
the first factory's company and another for the second's; a person assigned to one
links only that one.) The binding is enforced, not a label:

- Linking is the person's own right (`integrations.ownAccount`, held by every signed-in
  account unless an administrator denies it per person or per factory). The factory must
  be live and in their reach; a person who reaches several factories links one
  connection per factory. Company (unbound) connections, endpoints, webhook tokens and
  push rules stay with integration administrators (`admin.integrations`).
- Only the owner uses a personal link, and only while they reach its factory. It cannot
  be shared with a person, a role or a factory — sharing would mean acting under the
  owner's external account, so each person links theirs. Database triggers (migration
  099) refuse a share or cross-factory mapping row from any writer, and shares written
  before the binding are revoked by the migration. A personal link is invisible to
  everybody but its owner (administrators see metadata only, to stop a compromised
  account).
- Losing the factory stops the link: use is refused, queued pushes/calls on it die with
  the reason on them, and the automated push queue skips it. The link stays dormant, so
  re-granting the factory restores it without re-entering secrets. Deactivating the
  factory stops its links the same way.
- Papers cross only within the factory: the push queue and dispatcher, a manual send,
  and the outbound queue all refuse or stop a paper of another factory on a bound
  connection, with the reason on the call. A mapping on a personal link names its
  factory; a non-administrator owner may add the pull mapping that raises their
  own records into papers of that factory, raised for them, and the push mapping
  that sends their own papers of that factory back out through their own sign-in,
  with the answer's code written onto the paper. The link is by user, not by paper
  type: the type on a mapping only says which of the owner's papers travel, and the
  mapping points at the type itself (`doc_type_id`, migration 101), with its code
  kept as a label. Status-change mappings stay company automation.
- Rebinding a personal link to another factory the owner reaches is refused while
  mappings for the old factory remain; unbinding it into a company connection is an
  administrator's act, and a shared company connection cannot become personal while
  its shares live.
- An unbound connection is a company connection: it follows its owner and may be
  shared, as before. A share on it grants reading through it — browsing the Navision
  archive and sending a paper through its endpoints — with every call naming the
  actor, the owner and the share. Listing its sources, pulling records into papers,
  adding a source, testing it and writing a value back stay the owner's alone,
  because they expose its configuration or act under the owner's credentials.

What a NAV account itself may see remains NAV's decision: a paper on a person's NAV
user appears to that person through their own link, and Flow neither widens nor
narrows it.

Paper hand-over (`POST /tracking/documents/:id/transfer`) names accounts: only the recorded holder hands
the original on (a manager with `tracking.paper` may move another person's paper, recorded as an
override), the receiver must be active and assigned to the factory the paper is in, and every hand-over
is a `paper_transfers` row shown on the paper's trail. A paper crosses factories by send/receive, never
by naming somebody elsewhere.

## The Navision modules mirror

The sidebar's Navision dropdown lists the published record sets (modules) a person may open:
through their own NAV sign-in (server address/IP, NAV username, password/access key — sealed,
never returned) or a link shared with them. Flow role gates the door (`integrations.ownAccount`,
`admin.integrations`, or `archive.view`); NAV permission sets decide what the signed-in NAV user
sees and may change inside each module, and only published OData/SOAP services appear at all —
unpublished objects are invisible and cannot be controlled from Flow. Records are read live and
create/update/delete write straight back through the owner's sign-in (shared links are read-only;
an administrator may write through a company connection), with NAV's real status returned and
every write audit-logged. Sync is as instant as NAV allows: writes echo when NAV answers, reads
re-poll every few seconds because NAV has no generic push — latency is network plus NAV response
time, never a guaranteed number of milliseconds. Windows credential type needs Kerberos/SPN and a
hostname; NavUserPassword over HTTPS is the route that works with an IP/host plus user/password.
