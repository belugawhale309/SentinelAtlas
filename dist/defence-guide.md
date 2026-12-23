# Defending against AI-enabled attacks

A vendor-neutral technical guide for security operations teams. December 2026.

This guide draws on 72 reviewed public reports of AI-enabled attacks in Sentinel Atlas. 53 were compromises. It names no victims or products, and it leaves out match strings, thresholds and indicators. Each organisation should set those itself and keep them private.

## What changes with AI

The techniques are mostly familiar. The pace is not. Published investigations describe stolen credentials being used within minutes, and movement across a network being completed within an hour. Three things follow:

1. **Detect behaviour, not tools.** AI agents can write new scripts for each target, so tool names and file hashes age quickly.
2. **Correlate across stages.** One weak signal may be noise. Several related signals on one identity or host in a short time are not.
3. **Decide on containment in advance.** Waiting for approval can take longer than the attack.

## 1. Telemetry to collect

| Source | Minimum fields | Why it matters |
|---|---|---|
| Endpoint and server processes | Time, host, user, process, parent process, arguments | Shows web server abuse, credential theft and persistence |
| Identity provider | User or workload identity, credential ID, source network, result, privilege changes | Shows stolen sessions and keys |
| Directory service | Replication requests, group changes, ticket requests | Shows attempts to control the domain |
| Cloud control plane | Caller, action, resource, source, result | Shows use of stolen cloud credentials |
| Web, API and application gateway | Source, identity, route, status, response size | Shows enumeration and bulk access |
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
