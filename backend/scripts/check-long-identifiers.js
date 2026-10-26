const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MAX_LENGTH = 64;
const APPLY_CHANGES = process.argv.includes("--apply");

const folders = ["migrations", "models"];
const files = [];
const renames = new Map();

function collectFiles(directory) {
  if (!fs.existsSync(directory)) return;

  for (const item of fs.readdirSync(directory, {
    withFileTypes: true,
  })) {
    const fullPath = path.join(directory, item.name);

    if (item.isDirectory()) {
      collectFiles(fullPath);
    } else if (/\.(js|sql)$/i.test(item.name)) {
      files.push(fullPath);
    }
  }
}

// Extract explicitly named MySQL indexes and constraints,
// plus Sequelize index-name properties.
function findIdentifiers(content) {
  const patterns = [
    /\bCONSTRAINT\s+(`[^`]+`|"[^"]+"|'[^']+'|[A-Za-z_][A-Za-z0-9_$]*)/gi,
    /\b(?:UNIQUE\s+)?(?:INDEX|KEY)\s+(`[^`]+`|"[^"]+"|'[^']+'|[A-Za-z_][A-Za-z0-9_$]*)/gi,
    /\bname\s*:\s*(['"`])([^'"`\r\n]+)\1/g,
  ];

  const names = new Set();

  for (const pattern of patterns) {
    for (const match of content.matchAll(pattern)) {
      const rawName = match[2] || match[1];
      const name = rawName.replace(/^['"`]|['"`]$/g, "");

      if (name.length > MAX_LENGTH) {
        names.add(name);
      }
    }
  }

  return names;
}

function makeShortName(original) {
  const hash = crypto
    .createHash("sha256")
    .update(original)
    .digest("hex")
    .slice(0, 8);

  // Keep the generated identifier within MySQL's 64-character limit.
  const prefix = original.slice(0, 55);

  return `${prefix}_${hash}`;
}

for (const folder of folders) {
  collectFiles(path.resolve(folder));
}

if (files.length === 0) {
  console.log("No migration or model files found.");
  process.exit(0);
}

// Build one consistent mapping for every long identifier found.
for (const file of files) {
  const content = fs.readFileSync(file, "utf8");

  for (const name of findIdentifiers(content)) {
    if (!renames.has(name)) {
      renames.set(name, makeShortName(name));
    }
  }
}

if (renames.size === 0) {
  console.log("No overlong named identifiers detected.");
  process.exit(0);
}

console.log("\nIdentifier rename plan:");

for (const [oldName, newName] of renames) {
  console.log(`${oldName} (${oldName.length})`);
  console.log(`  -> ${newName} (${newName.length})`);
}

if (!APPLY_CHANGES) {
  console.log(
    "\nDry run only. No files were changed.\n" +
    "Review the rename plan, then run with --apply to modify files."
  );
  process.exit(0);
}

// Replace exact identifier strings in all scanned files.
let changedFiles = 0;

for (const file of files) {
  let content = fs.readFileSync(file, "utf8");
  const original = content;

  for (const [oldName, newName] of renames) {
    content = content.split(oldName).join(newName);
  }

  if (content !== original) {
    const backupPath = `${file}.bak`;

    if (!fs.existsSync(backupPath)) {
      fs.copyFileSync(file, backupPath);
    }

    fs.writeFileSync(file, content, "utf8");
    changedFiles++;

    console.log(`Updated: ${file}`);
    console.log(`Backup:  ${backupPath}`);
  }
}

console.log(`\nFinished. Updated ${changedFiles} file(s).`);
console.log("Review all changes before running migrations.");