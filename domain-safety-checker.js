#!/usr/bin/env node
/**
 * Domain Safety Checker with VirusTotal Integration
 * Automatically checks domains before approval with rate limiting
 */

const https = require("https");
const fs = require("fs").promises;
const path = require("path");

// Configuration
const CONFIG = {
  VIRUSTOTAL_API_KEY: process.env.VIRUSTOTAL_API_KEY || "",
  RATE_LIMIT: 4, // VirusTotal free tier: 4 requests per minute
  RATE_WINDOW_MS: 60000, // 1 minute
  SETTINGS_PATH: path.join(__dirname, ".vscode", "settings.json"),
  MIN_SAFE_THRESHOLD: 2, // Max malicious detections allowed
  AUTO_APPROVE_SAFE: true,
  LOG_FILE: path.join(__dirname, "domain-checks.log"),
};

class RateLimiter {
  constructor(maxRequests, windowMs) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.requests = [];
  }

  async waitForSlot() {
    const now = Date.now();
    this.requests = this.requests.filter((time) => now - time < this.windowMs);

    if (this.requests.length >= this.maxRequests) {
      const oldestRequest = this.requests[0];
      const waitTime = this.windowMs - (now - oldestRequest);
      await new Promise((resolve) => setTimeout(resolve, waitTime + 100));
      return this.waitForSlot();
    }

    this.requests.push(now);
  }
}

class DomainSafetyChecker {
  constructor() {
    this.rateLimiter = new RateLimiter(
      CONFIG.RATE_LIMIT,
      CONFIG.RATE_WINDOW_MS,
    );
    this.cache = new Map();
  }

  async checkDomain(domain) {
    // Check cache first
    if (this.cache.has(domain)) {
      return this.cache.get(domain);
    }

    await this.rateLimiter.waitForSlot();

    const result = await this.queryVirusTotal(domain);
    this.cache.set(domain, result);
    await this.logCheck(domain, result);

    return result;
  }

  queryVirusTotal(domain) {
    return new Promise((resolve, reject) => {
      const cleanDomain = domain
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .replace(/\*/g, "");

      const options = {
        hostname: "www.virustotal.com",
        path: `/api/v3/domains/${cleanDomain}`,
        method: "GET",
        headers: {
          "x-apikey": CONFIG.VIRUSTOTAL_API_KEY,
        },
      };

      const req = https.request(options, (res) => {
        let data = "";

        res.on("data", (chunk) => {
          data += chunk;
        });

        res.on("end", () => {
          try {
            if (res.statusCode === 200) {
              const json = JSON.parse(data);
              const stats = json.data.attributes.last_analysis_stats;

              resolve({
                domain: cleanDomain,
                safe: stats.malicious <= CONFIG.MIN_SAFE_THRESHOLD,
                malicious: stats.malicious,
                suspicious: stats.suspicious,
                harmless: stats.harmless,
                undetected: stats.undetected,
                timestamp: new Date().toISOString(),
              });
            } else if (res.statusCode === 404) {
              // Domain not found in VT database - treat as potentially safe but unverified
              resolve({
                domain: cleanDomain,
                safe: true,
                malicious: 0,
                suspicious: 0,
                harmless: 0,
                undetected: 0,
                note: "Domain not found in VirusTotal database",
                timestamp: new Date().toISOString(),
              });
            } else {
              reject(
                new Error(`VirusTotal API error: ${res.statusCode} - ${data}`),
              );
            }
          } catch (error) {
            reject(error);
          }
        });
      });

      req.on("error", (error) => {
        reject(error);
      });

      req.end();
    });
  }

  async logCheck(domain, result) {
    const logEntry = `[${result.timestamp}] ${domain} - Safe: ${result.safe} (Malicious: ${result.malicious}, Suspicious: ${result.suspicious})${result.note ? " - " + result.note : ""}\n`;

    try {
      await fs.appendFile(CONFIG.LOG_FILE, logEntry);
    } catch (error) {
      console.error("Failed to write log:", error.message);
    }
  }

  async batchCheckDomains(domains) {
    const results = [];

    for (const domain of domains) {
      try {
        const result = await this.checkDomain(domain);
        results.push(result);

        console.log(
          `✓ Checked ${domain}: ${result.safe ? "✅ SAFE" : "⚠️  UNSAFE"}`,
        );
        if (!result.safe) {
          console.log(`  └─ Malicious detections: ${result.malicious}`);
        }
      } catch (error) {
        console.error(`✗ Failed to check ${domain}: ${error.message}`);
        results.push({
          domain,
          safe: false,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
      }
    }

    return results;
  }

  async autoApproveFromSettings() {
    try {
      const settingsContent = await fs.readFile(CONFIG.SETTINGS_PATH, "utf-8");
      const settings = JSON.parse(settingsContent);
      const urlApprovals = settings["chat.tools.urls.autoApprove"] || {};

      const domains = Object.keys(urlApprovals)
        .filter(
          (url) => url.startsWith("https://") || url.startsWith("http://"),
        )
        .map((url) => url.replace(/^https?:\/\//, "").replace(/\/.*$/, ""));

      const uniqueDomains = [...new Set(domains)].filter(
        (d) => !d.includes("*"),
      );

      console.log(
        `\n🔍 Checking ${uniqueDomains.length} domains from settings.json...\n`,
      );

      const results = await this.batchCheckDomains(uniqueDomains);

      const unsafe = results.filter((r) => !r.safe);

      console.log(`\n📊 Summary:`);
      console.log(`   Total checked: ${results.length}`);
      console.log(`   Safe: ${results.length - unsafe.length}`);
      console.log(`   Unsafe: ${unsafe.length}`);

      if (unsafe.length > 0) {
        console.log(`\n⚠️  Unsafe domains detected:`);
        unsafe.forEach((r) => {
          console.log(`   - ${r.domain} (Malicious: ${r.malicious || "N/A"})`);
        });
      }

      return results;
    } catch (error) {
      console.error("Error reading settings:", error.message);
      throw error;
    }
  }
}

// CLI Interface
async function main() {
  const args = process.argv.slice(2);

  if (!CONFIG.VIRUSTOTAL_API_KEY) {
    console.error("❌ VIRUSTOTAL_API_KEY environment variable not set");
    process.exit(1);
  }

  const checker = new DomainSafetyChecker();

  if (args.length === 0) {
    console.log("🔐 Domain Safety Checker with VirusTotal\n");
    console.log("Usage:");
    console.log("  node domain-safety-checker.js [domain1] [domain2] ...");
    console.log("  node domain-safety-checker.js --auto-check-settings");
    console.log("\nOptions:");
    console.log(
      "  --auto-check-settings   Check all domains from .vscode/settings.json",
    );
    process.exit(0);
  }

  if (args[0] === "--auto-check-settings") {
    await checker.autoApproveFromSettings();
  } else {
    await checker.batchCheckDomains(args);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error("Fatal error:", error);
    process.exit(1);
  });
}

module.exports = { DomainSafetyChecker, RateLimiter };
