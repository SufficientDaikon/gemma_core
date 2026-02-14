Overnight web-access safety policy for this workspace

1. Global allow with guardrails

- Web access can target any website.
- Before fetching content from a domain that is not explicitly known-safe in workspace/user approvals, run the risk workflow below.

2. Risk workflow for unknown domains (required)

- Compute a heuristic risk score from 0-100 before any content fetch.
- Use these signals:
  - Strong positive risk: newly seen/random-looking domain, suspicious URL paths, typo-squatting patterns, URL shorteners, or mismatched brand/domain cues.
  - Medium risk: low context, non-doc/community pages with unknown provenance.
  - Lower risk: official docs, major vendor domains, well-known package/repo hosts.

3. Thresholds

- Score < 40: proceed with normal fetch.
- Score 40-69: do not fetch page content yet; query VirusTotal first.
- Score >= 70: treat as high-risk; query VirusTotal first and do not proceed unless VT is clean/undetected.

4. VirusTotal verdict handling

- malicious > 0: block and stop.
- suspicious > 0: block by default and require explicit user override.
- clean/undetected: allow fetch and proceed.

5. Public API rate-limit behavior (hands-off)

- Assume public VirusTotal API constraints.
- Max pace: 1 VirusTotal request every 16 seconds.
- Deduplicate checks in-session (same domain/URL should not be rechecked unless explicitly necessary).
- On rate/quota errors (for example HTTP 429), wait and retry automatically with backoff:
  - wait 60s, then 120s, 240s, 480s
  - max retries: 4
- If retries are exhausted, stop and report blocker.

6. Missing tool/key behavior

- If VirusTotal tools are unavailable or credentials are missing, do not fetch unknown-domain content; ask user once for remediation.

7. Autonomy mode

- Continue autonomously under this policy.
- Only interrupt user for missing credentials/tools, risky verdicts, explicit override requests, or exhausted retries.
