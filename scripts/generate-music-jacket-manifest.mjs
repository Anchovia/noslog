import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const projectRoot = process.cwd();
const jacketDirectory = path.join(projectRoot, "public", "bg");
const manifestPath = path.join(
    projectRoot,
    "lib",
    "generated",
    "music-jacket-indexes.json"
);

const jacketIndexes = (await readdir(jacketDirectory))
    // 자켓은 WebP로 둡니다. PNG를 넣었다면 먼저 convert-music-jackets를 돌립니다.
    .filter((fileName) => fileName.toLowerCase().endsWith(".webp"))
    .map((fileName) => path.parse(fileName).name)
    .sort();

// 목록은 화면 코드에 실려 가므로 이름의 앞 8자만 담습니다. lib/music/jackets.ts의 길이와 같아야 합니다.
// 겹치면 다른 곡의 자켓이 나오므로 생성을 실패시킵니다.
const jacketKeys = jacketIndexes.map((index) => index.slice(0, 8));
const duplicated = jacketKeys.filter(
    (key, position) => jacketKeys.indexOf(key) !== position
);
if (duplicated.length)
    throw new Error(
        `Music jacket names share the first 8 characters: ${duplicated.join(", ")}`
    );

await writeFile(manifestPath, `${JSON.stringify(jacketKeys, null, 4)}\n`);

console.info(`Generated music jacket manifest (${jacketIndexes.length} files)`);
