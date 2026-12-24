# Defending against AI-enabled attacks

A vendor-neutral technical guide for security operations teams. December 2026.

This guide draws on 72 reviewed public reports of AI-enabled attacks in Sentinel Atlas. 53 were compromises. It names no victims or commercial products, and it leaves out match strings, thresholds and indicators. Each organisation should set those itself and keep them private.

## What changes with AI

The techniques are mostly familiar. The pace is not. Published investigations describe stolen credentials being used within minutes, and movement across a network being completed within an hour. Three things follow:

1. **Detect behaviour, not tools.** AI agents can write new scripts for each target, so tool names and file hashes age quickly.
2. **Correlate across stages.** One weak signal may be noise. Several related signals on one identity or host in a short time are not.
3. **Decide on containment in advance.** Waiting for approval can take longer than the attack.

## ARTEX and agentic attack vectors

ARTEX is an openly available framework that directs AI agents to carry out penetration tests. Public authorities and researchers report that criminals and state-linked groups also use it for real intrusions. Similar frameworks and renamed copies exist, so defend against the behaviour below rather than the name.

**Broad** means at least four of the publishers reviewed for this guide describe the vector. **Several** means two or three. Publishers sometimes cite each other, so these are not counts of independent cases.

| ID | Vector | What agents do | Limit it by | ATT&CK | Reported by |
|---|---|---|---|---|---|
| A1 | Overlooked internet-facing systems | Test partner portals, development tools, old services and forgotten interfaces for weak logins, injection and missing authentication | Keep an inventory, remove exposure, change default credentials | T1190, T1133 | Broad |
| A2 | Exposed secrets | Collect keys from code, client-side scripts, logs and configuration, then try each one everywhere at once | Scan continuously, rotate on discovery, use short-lived credentials | T1552.001 | Broad |
| A3 | Cloud control plane | Check whose key it is, list services in bursts, then look for secrets, storage and roles to assume | Least privilege, alerts on bursts of denied calls, restricted metadata access | T1078.004, T1580, T1526 | Broad |
| A4 | Forged or weakly checked tokens | Submit unsigned or altered single sign-on assertions and access tokens, and tamper with sign-in callbacks | Verify signature, issuer, audience and expiry on every request. Rotate signing keys | T1606 | Several |
| A5 | Trusted applications and suppliers | Use a supplier's existing permissions, or add credentials to an application that is already trusted | Review consent and app-only sign-ins, limit scope, alert on new credentials | T1199, T1098.001 | Several |
| A6 | Build and deployment systems | Read pipeline secrets, change workflows and register their own build runners | Require review for workflow changes, isolate runners, restrict who can register them | T1195.002, T1552 | Several |
| A7 | Software, app and model distribution | Replace download packages, or publish AI models and components that run code when loaded | Sign and verify artefacts, block untrusted model code, separate publishing rights | T1195 | Several |
| A8 | AI services and tool servers | Look for open model gateways and tool servers, steal model keys and reach internal systems through over-privileged tools | Authenticate every AI endpoint, give tools minimal rights, cap spending and usage | T1190, T1496 | Several |
| A9 | Internal movement | Place web shells and tunnels, steal directory credentials and move to other hosts | Use cases D1 to D6 and section 5 | T1505.003, T1572, T1003, T1021 | Broad |
| A10 | Persistence through identity | Create accounts, enrol new sign-in factors, add keys and change trust policies | Alert on every new privileged identity or factor. Revoke sessions as well as passwords | T1136, T1098 | Broad |
| A11 | Direct financial abuse | Look for payout, wallet, gift card and signing functions | Limit transaction values, approve new recipients separately, isolate signing keys | T1657 | Several |

### Recognise agent behaviour

- Several attack paths run at the same time against one organisation, often from different addresses.
- A blocked route is quickly replaced by another. One successful block does not mean the attempt is over.
- Small, harmless-looking test actions check what a credential can do before it is used in earnest.
- A secret found in one system is tried against others almost immediately.
- Test accounts, files or jobs with regular, numbered names appear across systems.

Search for all related identities, keys and test objects before declaring an incident closed.

### Use indicator lists with care

An exposed ARTEX console shows that the tool is installed. It does not prove malicious use, because researchers and authorised testers run it too. In the public collection reviewed for this guide, 250 of 3,295 reported addresses carried high or confirmed confidence. Addresses are also reassigned over time.

1. Use address lists to enrich and search, not as an automatic block list.
2. Check the original source, date and confidence of each entry.
3. Give every entry an expiry date.
4. Put lasting effort into behaviour-based detection.

Leads for this section came from the ARTEX IOCs repository by Cipher Cortex (MIT licence, 23 December 2026). The vectors were checked against public notices and investigations from the publishers it cites.

## 1. Telemetry to collect

| Source | Minimum fields | Why it matters |
|---|---|---|
| Endpoint and server processes | Time, host, user, process, parent process, arguments | Shows web server abuse, credential theft and persistence |
| Identity provider | User or workload identity, credential ID, source network, result, privilege changes | Shows stolen sessions and keys |
| Directory service | Replication requests, group changes, ticket requests | Shows attempts to control the domain |
| Cloud control plane | Caller, action, resource, source, result | Shows use of stolen cloud credentials |
| Web, API and application gateway | Source, identity, route, status, response size | Shows enumeration and bulk access |
| Build and deployment systems | Workflow changes, runner registration, secret access, publishing | Shows pipeline and supply chain abuse |
| AI gateways and tool servers | Caller, model or tool, volume, cost, result | Shows stolen model keys and tool abuse |
| DNS and outbound network flows | Source workload, destination, duration, volume | Shows tunnels and data theft |
| Backup platform | Sign-ins, policy changes, restores, deletions | Shows abuse of recovery systems |

Synchronise clocks. Send logs to storage that production administrators cannot alter. Include Linux, internal-only servers and build systems.

## 2. Detection use cases

| ID | Behaviour to detect | Main data | ATT&CK |
|---|---|---|---|
| D1 | A web or application service starts a command interpreter or an unexpected child process | Endpoint | T1505.003 |
| D2 | A process reads protected operating system credential stores without an approved reason | Endpoint | T1003 |
| D3 | An identity that is not a directory server requests directory replication | Directory | T1003.006 |
| D4 | A server opens a long-lived outbound connection that relays traffic to internal systems | Endpoint, network | T1572, T1090 |
| D5 | A new privileged scheduled job or service runs from a location that ordinary users or web services can write to | Endpoint | T1053, T1543 |
| D6 | One identity reaches far more systems than its own history or peer group | Identity, endpoint | T1021 |
| D7 | A workload requests cloud instance credentials when its role does not need them | Endpoint, cloud | T1552.005 |
| D8 | A workload identity or key is used from a new network or for new types of action | Identity, cloud | T1078.004 |
| D9 | A highly privileged role is granted outside an approved change | Identity | T1098 |
| D10 | A client tries many routes or object IDs, mostly fails, then succeeds | Web, API | T1595.003 |
| D11 | One session reads or exports far more records than normal | API, database | T1530, T1213 |
| D12 | Backups are deleted, retention is reduced, or data is restored to a new location | Backup | T1490 |
| D13 | A cloud identity checks who it is, then makes a burst of discovery calls with many denials | Cloud | T1580, T1526 |
| D14 | A credential, owner or permission is added to an existing trusted application | Identity | T1098.001 |
| D15 | A build runner is registered, or a workflow that can read secrets changes, outside an approved process | Build system | T1195.002 |
| D16 | A token with an invalid signature, issuer or audience is presented, especially repeatedly | Web, identity | T1606 |
| D17 | An AI model key or tool server is used from a new network or at an unusual volume | AI gateway | T1496 |

### Correlation logic

This is where speed becomes a detection advantage. In platform-neutral form:

```text
FOR each host or identity, over a short sliding window:
    stages  = distinct ATT&CK tactics among related signals
    context = asset criticality + internet exposure + privilege held

    IF stages reaches the local limit
       OR (any credential-theft signal AND privilege is high):
        create one high-priority incident
        attach related processes, sessions, connections and identities
        run the containment decision in section 4
```

Link signals by host, identity, session and credential ID. Do not link by source address alone, because attackers change addresses.

### Set a baseline

- Learn normal behaviour separately for people, workload identities and servers.
- Compare each identity with its own history **and** with similar identities.
- Treat a new account with no history as higher risk, not as normal.
- Keep thresholds, exceptions and automation limits out of public documents and repositories.

## 3. Cloud and exposure controls

Single findings create noise. Prioritise combinations that form an attack path:

| ID | Condition | Treatment |
|---|---|---|
| E1 | Internet-exposed workload + vulnerability known to be exploited + privileged identity | Close the exposure first, then patch and reduce privilege |
| E2 | Readable secret + access to another system | Rotate the secret, then remove it from the source |
| E3 | Long-lived or unused key that is still active | Replace with short-lived workload identity |
| E4 | Workload identity that can change permissions or run commands on other systems | Limit it to named actions and resources |
| E5 | Management, database or backup interface reachable from the internet | Move to private access with strong authentication |
| E6 | Instance metadata service that accepts requests without a session token | Require session-based requests and restrict access |
| E7 | Production identity that can delete backups | Separate administration and use immutable copies |
| E8 | Third-party integration with broad access and no owner | Assign an owner, reduce scope, set an expiry date |

Run these checks before deployment and continuously afterwards.

## 4. Response

| Stage | Action |
|---|---|
| **Validate** | Confirm the signal against a second data source. Rule out approved tests and changes. |
| **Preserve** | Capture volatile data and protect relevant logs, if this does not delay urgent containment. |
| **Contain** | Isolate the host, revoke sessions, disable the identity and block the relay path. |
| **Scope** | Trace every system the identity reached and every secret the host could read. |
| **Eradicate** | Remove persistence, fix the entry point, and rotate all exposed secrets. |
| **Recover** | Restore from a known-good state. Increase monitoring for repeat attempts. |
| **Learn** | Turn each missed step into a tested detection or a preventive control. |

Contain the **identity and the host together**. Isolating only the host leaves stolen credentials usable elsewhere.

Agree beforehand which actions are automatic, which need a person, and who can decide at any hour. Assess the safety and service impact for critical systems. Exercise the plan regularly.

## 5. Limit lateral movement

1. Deny direct workstation-to-workstation administration.
2. Allow server administration only from dedicated, hardened hosts.
3. Require phishing-resistant multi-factor authentication for privileged and remote access.
4. Grant administrator rights for a limited time and a stated purpose.
5. Use a unique local administrator credential on every device.
6. Deny outbound internet access from servers unless a named destination is needed.
7. Isolate backup, identity and build systems from general networks.
8. Require authentication and object-level authorisation on every internal API.

## 6. Deepfake and voice impersonation

Eleven of the 72 reports involve deepfake video or voice cloning. Technical monitoring alone will not reliably stop this.

- Confirm payments, bank changes, credential resets and privilege requests through a separate, already known contact route.
- Require a second approver. Seniority and urgency must not bypass the process.
- Make it easy to pause a request, and support staff who do.

## 7. Using threat reports

A headline is a lead, not evidence. Before acting:

1. Find the original statement from the affected organisation, an authority or a direct investigator.
2. Check whether you have the affected technology, integration or data relationship.
3. Search your own telemetry for the reported **behaviour**.
4. Rotate credentials if the supplier confirms exposure or your evidence supports it.
5. Record what is confirmed, suspected and unknown.

## 8. Measure and test

| Measure | Question it answers |
|---|---|
| Time from first signal to containment | Are we faster than the attack? |
| Share of critical assets sending complete telemetry | Where are we blind? |
| Share of use cases tested in the last quarter | Do detections still work? |
| Share of privileged identities using short-lived access | How useful is a stolen credential? |
| Time to rotate all secrets on a host | Can we remove access quickly? |

Test only with written authorisation, in a controlled environment. Start each detection in alert-only mode, review false positives, then automate one action at a time.

## Limits

The reports are a selective public collection, not a measure of all attacks. Many descriptions of AI use come from the affected organisations. These use cases are design guidance and need local engineering and testing. No control set guarantees prevention.

Technique identifiers refer to MITRE ATT&CK.
