const fs = require("fs");

const n = Number(fs.readFileSync(process.argv[2], "utf8").trim());
const tokens = fs.readFileSync(process.argv[3], "utf8").split(/\s+/).filter(Boolean);
process.exit(tokens.length === 1 && tokens[0] === String(2 * n) ? 42 : 43);
