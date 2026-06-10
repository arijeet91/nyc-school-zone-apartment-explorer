import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";

const root = "C:/Users/rache/OneDrive/Documents/Real Estate";
const defaultConfigPath = path.join(root, "config/sources/apify-streeteasy-prototype.json");

function parseArgs(argv) {
  const args = { command: argv[2] ?? "plan" };
  for (let index = 3; index < argv.length; index += 1) {
    const arg = argv[index];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = argv[index + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      index += 1;
    }
  }
  return args;
}

function toInteger(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function safeSegment(value) {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-|-$/g, "");
}

function buildStartUrls(config) {
  return config.search_urls.map((url) => ({ url }));
}

function buildInput(config, providerConfig, maxResults) {
  const input = structuredClone(providerConfig.input);
  input.startUrls = buildStartUrls(config);
  input[providerConfig.result_limit_field] = maxResults;
  return input;
}

function estimateActorCharge(providerConfig, maxResults) {
  const perThousand = providerConfig.pricing?.usd_per_1000_results;
  if (!perThousand) return null;
  return Math.ceil(maxResults * 100) / 100 * (perThousand / 1000);
}

function outputPaths(config, providerName, runId) {
  const directory = path.join(root, config.output_root, safeSegment(providerName), safeSegment(runId));
  return {
    directory,
    items: path.join(directory, "items.json"),
    input: path.join(directory, "input.json"),
    manifest: path.join(directory, "manifest.json")
  };
}

async function writeJson(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

async function runActorSync({ actorId, input, token }) {
  const encodedActorId = encodeURIComponent(actorId);
  const url = new URL(`https://api.apify.com/v2/acts/${encodedActorId}/run-sync-get-dataset-items`);
  url.searchParams.set("token", token);
  url.searchParams.set("format", "json");
  url.searchParams.set("clean", "true");

  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input)
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Apify actor failed with HTTP ${response.status}: ${text.slice(0, 1000)}`);
  }
  return text ? JSON.parse(text) : [];
}

async function main() {
  const args = parseArgs(process.argv);
  const configPath = path.resolve(root, args.config ?? defaultConfigPath);
  const config = JSON.parse(await fs.readFile(configPath, "utf8"));
  const providerName = args.provider ?? "crawlerbros";
  const providerConfig = config.providers[providerName];
  if (!providerConfig) {
    throw new Error(`Unknown provider "${providerName}". Choose one of: ${Object.keys(config.providers).join(", ")}`);
  }

  const maxResults = toInteger(args["max-results"], config.default_max_results);
  const runId = args["run-id"] ?? config.default_run_id;
  const input = buildInput(config, providerConfig, maxResults);
  const estimatedActorChargeUsd = estimateActorCharge(providerConfig, maxResults);
  const paths = outputPaths(config, providerName, runId);
  const requestHash = createHash("sha256").update(JSON.stringify({ providerName, input })).digest("hex").slice(0, 16);

  const plan = {
    provider: providerName,
    display_name: providerConfig.display_name,
    actor_id: providerConfig.actor_id,
    run_id: runId,
    max_results: maxResults,
    search_urls: config.search_urls,
    estimated_actor_charge_usd: estimatedActorChargeUsd === null ? null : Number(estimatedActorChargeUsd.toFixed(4)),
    output_directory: path.relative(root, paths.directory).replaceAll("\\", "/"),
    request_hash: requestHash,
    input
  };

  if (args.command === "plan" || args["dry-run"]) {
    console.log(JSON.stringify(plan, null, 2));
    return;
  }

  if (args.command !== "run") {
    throw new Error(`Unknown command "${args.command}". Use "plan" or "run".`);
  }

  const token = process.env.APIFY_TOKEN;
  if (!token) {
    throw new Error("APIFY_TOKEN is required for run. Use the plan command to inspect cost/input without calling Apify.");
  }

  const items = await runActorSync({
    actorId: providerConfig.actor_id,
    input,
    token
  });

  const manifest = {
    ...plan,
    retrieved_at: new Date().toISOString(),
    item_count: Array.isArray(items) ? items.length : null,
    apify_endpoint: "run-sync-get-dataset-items",
    raw_items_file: path.relative(root, paths.items).replaceAll("\\", "/"),
    raw_input_file: path.relative(root, paths.input).replaceAll("\\", "/")
  };

  await writeJson(paths.input, input);
  await writeJson(paths.items, items);
  await writeJson(paths.manifest, manifest);
  console.log(JSON.stringify(manifest, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
