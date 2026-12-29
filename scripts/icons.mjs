import fs from "fs"; import { createRequire } from "module";
const require=createRequire(import.meta.url); const set=require("@iconify-json/game-icons/icons.json").icons;
const src=fs.readFileSync("lib/roles.ts","utf8"); const names=new Set([...src.matchAll(/icon: "([^"]+)"/g)].map(m=>m[1]));
["moon","sun","tombstone","bloody-sword","wolf-howl","hourglass","vote","candle-light","village","broken-heart"].forEach(n=>names.add(n));
const out={},miss=[]; for(const n of names) set[n]?out[n]=set[n].body.replace(/fill="[^"]*"/g,'fill="currentColor"'):miss.push(n);
fs.writeFileSync("lib/icons.json",JSON.stringify(out)); console.log(Object.keys(out).length,"missing:",miss);
