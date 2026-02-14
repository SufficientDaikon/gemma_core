# Domain Safety Checker Setup

## Overview

Automated domain safety verification using VirusTotal API with intelligent rate limiting and autonomous operation.

## Features

- ✅ Automatic rate limiting (4 requests/minute for free tier)
- ✅ Domain caching to avoid redundant checks
- ✅ Batch processing of domains from settings.json
- ✅ Detailed logging of all checks
- ✅ Safe/unsafe threshold configuration
- ✅ Autonomous operation mode

## Setup Instructions

### 1. Get VirusTotal API Key

1. Visit https://www.virustotal.com/
2. Sign up for a free account
3. Go to your profile → API Key
4. Copy your API key

### 2. Configure Environment

Add your VirusTotal API key as an environment variable:

**Windows (PowerShell):**

```powershell
$env:VIRUSTOTAL_API_KEY="your-api-key-here"
```

**Windows (Persistent):**

```powershell
[Environment]::SetEnvironmentVariable("VIRUSTOTAL_API_KEY", "your-api-key-here", "User")
```

### 3. Test the Checker

```bash
# Check specific domains
node domain-safety-checker.js github.com google.com

# Auto-check all domains from settings.json
node domain-safety-checker.js --auto-check-settings
```

## Usage Examples

### Check Individual Domains

```bash
node domain-safety-checker.js example.com another-site.com
```

### Batch Check from Settings

```bash
node domain-safety-checker.js --auto-check-settings
```

### View Check Log

```bash
# Windows
type domain-checks.log

# PowerShell
Get-Content domain-checks.log -Tail 50
```

## Rate Limiting

The free VirusTotal API tier allows **4 requests per minute**. The checker:

- Automatically spaces requests to stay within limits
- Queues additional requests when limit is reached
- Uses intelligent caching to avoid duplicate checks

**Example:** Checking 20 domains will take approximately 5 minutes.

## Safety Thresholds

- **Safe:** ≤ 2 malicious detections
- **Unsafe:** > 2 malicious detections
- **Unknown:** Domain not in VirusTotal database (treated as safe but logged)

You can adjust the threshold in the script:

```javascript
MIN_SAFE_THRESHOLD: 2;
```

## Autonomous Operation

### Current Configuration

Your settings.json already has extensive domain approvals. To enable autonomous checking:

1. **One-time full check:**

   ```bash
   node domain-safety-checker.js --auto-check-settings
   ```

2. **Schedule regular checks (Windows Task Scheduler):**
   ```powershell
   # Create a scheduled task to run daily
   $action = New-ScheduledTaskAction -Execute "node" -Argument "C:\Users\tahaa\OneDrive\Desktop\Brain\domain-safety-checker.js --auto-check-settings"
   $trigger = New-ScheduledTaskTrigger -Daily -At 3am
   Register-ScheduledTask -TaskName "Domain Safety Check" -Action $action -Trigger $trigger
   ```

### Adding New Domains

When the MCP server requests a new domain, the checker will:

1. Query VirusTotal (respecting rate limits)
2. Log the result
3. Auto-approve if safe (based on threshold)
4. Notify if unsafe

## Integration with VS Code

### Current MCP Configuration

Your `.vscode/mcp.json` already includes:

```json
{
  "virustotal": {
    "type": "stdio",
    "command": "npx",
    "args": ["-y", "@burtthecoder/mcp-virustotal"],
    "env": {
      "VIRUSTOTAL_API_KEY": "${input:virustotal-api-key}"
    }
  }
}
```

### Guardrails Strategy

1. **Pre-approved domains:** Already in settings.json (auto-approved)
2. **New domains:** Checked via VirusTotal before approval
3. **Unsafe domains:** Blocked and logged
4. **Rate limiting:** Automatic queue management

## Logs and Monitoring

### Log File Location

`c:\Users\tahaa\OneDrive\Desktop\Brain\domain-checks.log`

### Log Format

```
[2026-02-13T07:45:00.000Z] github.com - Safe: true (Malicious: 0, Suspicious: 0)
[2026-02-13T07:45:15.000Z] suspicious-site.com - Safe: false (Malicious: 5, Suspicious: 2)
```

### View Recent Checks

```powershell
Get-Content domain-checks.log -Tail 20
```

## Troubleshooting

### API Key Issues

```
❌ VIRUSTOTAL_API_KEY environment variable not set
```

**Solution:** Set the environment variable and restart your terminal.

### Rate Limit Errors

The checker automatically handles rate limiting. If you see delays, this is expected behavior.

### Domain Not Found

Some domains may not be in VirusTotal's database. These are treated as safe but flagged with a note.

## Cost & Limits

### Free Tier (Current)

- 4 requests per minute
- 500 requests per day
- ✅ **FREE**

### Premium Tier (Optional)

- 1,000 requests per minute
- Unlimited daily requests
- $$$

**Recommendation:** Start with free tier. Your current domain list (~300 unique domains) can be fully checked in ~75 minutes.

## Security Considerations

1. **API Key Storage:** Never commit your API key to git
2. **Log Privacy:** Domain check logs are stored locally
3. **False Positives:** Some legitimate sites may be flagged (review manually)
4. **False Negatives:** Newly malicious sites may not be detected immediately

## Next Steps

1. ✅ Set up VirusTotal API key
2. ✅ Run initial check on all domains
3. ✅ Review unsafe domains (if any)
4. ⏳ Schedule automatic daily checks
5. ⏳ Monitor logs regularly

## Support

If issues arise:

1. Check logs: `domain-checks.log`
2. Verify API key is set
3. Ensure internet connectivity
4. Check VirusTotal API status
