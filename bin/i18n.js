#!/usr/bin/env node
/**
 * Translation pipeline for Darkify.
 *
 * The admin panel is a React SPA, so half the user-facing strings live in
 * `darkify-react/src/**` rather than in PHP. The old gulp `makepot` task ran
 * gulp-wp-pot over `**\/*.php` only, which meant the entire settings UI was
 * absent from the POT and could not be translated at all. This script uses
 * `wp i18n`, which understands both PHP and JS/JSX.
 *
 * Commands:
 *   node bin/i18n.js pot     regenerate languages/darkify.pot
 *   node bin/i18n.js json    build .mo + JED .json for every .po
 *   node bin/i18n.js         both, in that order
 */

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const LANG_DIR = path.join(ROOT, "languages");
const DOMAIN = "darkify";

// The single script handle `wp_set_script_translations()` is called with, as a
// plugin-relative path. WordPress derives the JSON filename from md5() of this
// exact string, so it must match what Assets.php enqueues.
const BUNDLE = "src/Admin/assets/js/darkify-admin.js";

// Where the React sources live. Every string extracted from here ends up in the
// one bundle above, so all of them map to it (see buildSourceMap).
const REACT_SRC = "darkify-react/src";

// The Gutenberg block's editor script, built by @wordpress/scripts from
// BLOCK_SRC. Its handle is registered from block.json and given translations in
// Darkify::create_darkify_block_init(); this is the path that call resolves.
const BLOCK_BUNDLE = "src/Admin/blocks/build/index.js";
const BLOCK_SRC = "src/Admin/blocks/src";

// `src/Admin/assets/js` holds the built 750KB IIFE bundle: scanning it makes the
// JS parser blow past its memory limit, and its strings are already covered by
// the React sources it was built from.
const EXCLUDE = [
  "node_modules",
  "vendor",
  "build",
  "bin",
  "src/Admin/assets/js",
  // Third-party dist bundles. "vendor" above only matches the composer dir at
  // the root; wp-cli still walked this one and its parser output overflowed the
  // subprocess buffer (spawnSync wp ENOBUFS).
  "src/assets/js/vendor",
  "darkify-react/node_modules",
  "darkify-react/dist",
].join(",");

/**
 * Run wp-cli.
 *
 * PHP 8.4 makes wp-cli's own internals emit a wall of deprecation notices that
 * bury real output, and the JS parser needs far more than the default memory
 * limit for a codebase this size.
 */
function wp(args) {
  return execFileSync("wp", [...args, "--allow-root"], {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    // wp-cli's make-pot is chatty on a codebase this size; the 1 MB default
    // truncates it into an ENOBUFS failure rather than a usable error.
    maxBuffer: 64 * 1024 * 1024,
    env: {
      ...process.env,
      WP_CLI_PHP_ARGS: "-d error_reporting=E_ALL&~E_DEPRECATED -d memory_limit=2G",
    },
  });
}

function pot() {
  wp([
    "i18n",
    "make-pot",
    ".",
    path.relative(ROOT, path.join(LANG_DIR, `${DOMAIN}.pot`)),
    `--domain=${DOMAIN}`,
    `--exclude=${EXCLUDE}`,
  ]);

  const contents = fs.readFileSync(path.join(LANG_DIR, `${DOMAIN}.pot`), "utf8");
  const total = (contents.match(/^msgid /gm) || []).length;
  const jsx = new Set(
    (contents.match(/^#: darkify-react\/\S+/gm) || []).map((l) => l.slice(3)),
  ).size;
  console.log(`POT: ${total} strings (${jsx} React source references).`);
}

/**
 * Map every React source file onto the built bundle.
 *
 * `wp i18n make-json` names each JSON file after the source file a string came
 * from. Left alone that yields ~30 JSON files keyed to `.jsx` paths that are
 * never enqueued, so WordPress loads none of them. The map collapses them onto
 * the one bundle path, producing a single JSON that `load_script_textdomain()`
 * actually looks for.
 */
function buildSourceMap() {
  const map = {};

  const walk = (current, bundle) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full, bundle);
      } else if (/\.(jsx?|tsx?)$/.test(entry.name)) {
        map[path.relative(ROOT, full)] = bundle;
      }
    }
  };

  walk(path.join(ROOT, REACT_SRC), BUNDLE);
  walk(path.join(ROOT, BLOCK_SRC), BLOCK_BUNDLE);
  return map;
}

function json() {
  const pos = fs
    .readdirSync(LANG_DIR)
    .filter((f) => f.startsWith(`${DOMAIN}-`) && f.endsWith(".po"));

  if (pos.length === 0) {
    console.log("No .po files in languages/ — nothing to compile.");
    return;
  }

  // .mo powers the PHP side; make-json below handles the JS side.
  wp(["i18n", "make-mo", path.relative(ROOT, LANG_DIR)]);

  const mapFile = path.join(LANG_DIR, ".source-map.json");
  fs.writeFileSync(mapFile, JSON.stringify(buildSourceMap(), null, 2));

  try {
    // Strings that only exist in PHP have no place in a JS translation file;
    // --no-purge keeps them in the .po so the PHP side still resolves them.
    wp([
      "i18n",
      "make-json",
      path.relative(ROOT, LANG_DIR),
      "--no-purge",
      `--use-map=${path.relative(ROOT, mapFile)}`,
    ]);
  } finally {
    fs.unlinkSync(mapFile);
  }

  for (const po of pos) {
    const locale = po.slice(DOMAIN.length + 1, -3);
    console.log(`${locale}: .mo + .json written.`);
  }
}

const command = process.argv[2] || "all";

if (command === "pot") {
  pot();
} else if (command === "json") {
  json();
} else {
  pot();
  json();
}
