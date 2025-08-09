/* eslint-disable no-console */
const fs = require('fs');

// Node 18+ has global fetch. For older Node, install undici or node-fetch.
let Wiktionary;
try {
  ({ Wiktionary } = require('wiktionary'));
} catch (e) {
  console.error('Please install the wiktionary package: npm i -D wiktionary');
  process.exit(1);
}

async function main() {
  console.log('Fetching top French words...');
  const freqUrl = 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2023/fr/fr_50k.txt';
  const text = await fetch(freqUrl).then((r) => r.text());
  const topFrenchWords = text
    .split('\n')
    .slice(0, 5000)
    .map((l) => l.trim().split(/\s+/)[0])
    .filter(Boolean);

  const wiki = new Wiktionary({ language: 'fr' });
  const dict = {};

  console.log('Building dictionary (optimized format)...');
  let count = 0;
  for (const word of topFrenchWords) {
    try {
      const entries = await wiki.getDefinitions(word);
      if (entries && entries.length) {
        const e0 = entries[0];
        dict[word] = {
          p: e0.partOfSpeech || null,
          d: (e0.definitions || []).slice(0, 3),
          e: (e0.examples || []).slice(0, 2)
        };
      }
    } catch (e) {
      // Skip errors, continue
    }
    count += 1;
    if (count % 100 === 0) console.log(`Processed ${count}/${topFrenchWords.length}`);
  }

  const outPath = './assets/dictionaries/wiktionary_fr_en.json';
  fs.mkdirSync('./assets/dictionaries', { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(dict));
  console.log(`Dictionary written: ${outPath} (${Object.keys(dict).length} entries)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
}); 