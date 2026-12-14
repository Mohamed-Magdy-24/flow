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
