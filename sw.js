// Service worker: deixa o app abrir sem internet.
// App (html, js, dados, icones): cache com versao, trocado quando o app muda.
// Imagens do mapa (tile.gta6map.io): guardadas conforme voce abre as areas, como o app de PC.
const VERSAO = 'app-a9f242ec8e';
const ARQUIVOS = [
  "./app.css",
  "./app.js",
  "./dados/icones/ahol-street-art.webp",
  "./dados/icones/airport.webp",
  "./dados/icones/ammu-nation-high-end.webp",
  "./dados/icones/ammu-nation-hunting.webp",
  "./dados/icones/ammu-nation-pawn.webp",
  "./dados/icones/ammu-nation-standard.webp",
  "./dados/icones/arcade.webp",
  "./dados/icones/atm.webp",
  "./dados/icones/bank.webp",
  "./dados/icones/bar.webp",
  "./dados/icones/base-jump.webp",
  "./dados/icones/basketball.webp",
  "./dados/icones/big-bank.webp",
  "./dados/icones/book-swap.webp",
  "./dados/icones/bus-stop.webp",
  "./dados/icones/cafe-takeout.webp",
  "./dados/icones/car-wash.webp",
  "./dados/icones/card-americas-next-top-hooker.webp",
  "./dados/icones/card-backyard-wrestling.webp",
  "./dados/icones/card-delights.webp",
  "./dados/icones/card-ed-comics.webp",
  "./dados/icones/card-jack-of-hearts.webp",
  "./dados/icones/card-legends-of-ratface.webp",
  "./dados/icones/card-liberty-city-penetrators.webp",
  "./dados/icones/card-liberty-city-swingers.webp",
  "./dados/icones/card-liberty-city-wrath.webp",
  "./dados/icones/card-los-santos-corkers.webp",
  "./dados/icones/card-los-santos-panic.webp",
  "./dados/icones/card-los-santos-pounders.webp",
  "./dados/icones/card-nine1nine.webp",
  "./dados/icones/card-right-wing.webp",
  "./dados/icones/card-vice-city-club-de-futbol.webp",
  "./dados/icones/card-vice-city-flamingos.webp",
  "./dados/icones/card-vice-city-manatees.webp",
  "./dados/icones/card-vice-city-narcos.webp",
  "./dados/icones/casual-street.webp",
  "./dados/icones/cocaine-flamingo.webp",
  "./dados/icones/convenience-store.webp",
  "./dados/icones/curiosity.png",
  "./dados/icones/drone-race.webp",
  "./dados/icones/easter-egg.webp",
  "./dados/icones/electronics.webp",
  "./dados/icones/ev-charger.webp",
  "./dados/icones/fence.webp",
  "./dados/icones/ferry-terminal.webp",
  "./dados/icones/fishing.webp",
  "./dados/icones/food-and-drink.webp",
  "./dados/icones/footwear.webp",
  "./dados/icones/formal.webp",
  "./dados/icones/gang-operation.webp",
  "./dados/icones/garage.webp",
  "./dados/icones/gas-station.webp",
  "./dados/icones/gold-doubloon.webp",
  "./dados/icones/golf.webp",
  "./dados/icones/gtadb-casas.png",
  "./dados/icones/gtadb-comida.png",
  "./dados/icones/gtadb-empresas.png",
  "./dados/icones/gtadb-governo.png",
  "./dados/icones/gtadb-hoteis.png",
  "./dados/icones/gtadb-industria.png",
  "./dados/icones/gtadb-lazer.png",
  "./dados/icones/gtadb-lojas.png",
  "./dados/icones/gtadb-natureza.png",
  "./dados/icones/gtadb-servicos.png",
  "./dados/icones/gtadb-transporte.png",
  "./dados/icones/gym.webp",
  "./dados/icones/haircut.webp",
  "./dados/icones/helipad.webp",
  "./dados/icones/hunting.png",
  "./dados/icones/kenton-treasure.webp",
  "./dados/icones/kitty-litter-lab.webp",
  "./dados/icones/knife-flight.webp",
  "./dados/icones/liquor-store.webp",
  "./dados/icones/luxury-watch.webp",
  "./dados/icones/magazine.webp",
  "./dados/icones/meditation.webp",
  "./dados/icones/message-bottle.png",
  "./dados/icones/meteorite.webp",
  "./dados/icones/mural.webp",
  "./dados/icones/nightclub.webp",
  "./dados/icones/noflusher-tag.webp",
  "./dados/icones/pay-n-spray.webp",
  "./dados/icones/payday-loan.webp",
  "./dados/icones/peewee-billboard.webp",
  "./dados/icones/playlist.webp",
  "./dados/icones/pool.webp",
  "./dados/icones/race.webp",
  "./dados/icones/random-event.webp",
  "./dados/icones/rare-animal.webp",
  "./dados/icones/real-place.png",
  "./dados/icones/safe.webp",
  "./dados/icones/safehouse.webp",
  "./dados/icones/scoop-container.webp",
  "./dados/icones/shooting-range.webp",
  "./dados/icones/smash-n-grab.webp",
  "./dados/icones/souvenir-swimwear.webp",
  "./dados/icones/sportswear.webp",
  "./dados/icones/standout-vehicle.webp",
  "./dados/icones/street-food.webp",
  "./dados/icones/stunt-jump.webp",
  "./dados/icones/style-magazine.webp",
  "./dados/icones/tattoo.webp",
  "./dados/icones/thrift.webp",
  "./dados/icones/train-station.webp",
  "./dados/icones/under-the-bridge.webp",
  "./dados/icones/underwater-discovery.webp",
  "./dados/icones/unique-animal.webp",
  "./dados/icones/unique-clothing.png",
  "./dados/icones/unique-weapon.webp",
  "./dados/icones/vehicle-mod-shop.webp",
  "./dados/icones/vehicle-rental.webp",
  "./dados/icones/vehicle-request-moses.webp",
  "./dados/icones/vehicle-request-randy.webp",
  "./dados/icones/waink-curiosity.webp",
  "./dados/icones/waink-landmark.webp",
  "./dados/icones/waink-sculpture.webp",
  "./dados/icones/wyman-car.webp",
  "./dados/icones/yellow-loot-box.webp",
  "./dados/locais.json",
  "./icone-180.png",
  "./icone-192.png",
  "./icone-512.png",
  "./",
  "./manifest.webmanifest"
];
const TILES = 'tiles-v1';
const MAX_TILES = 4000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSAO && k !== TILES && k !== 'flags').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// As imagens vem de outro site sem CORS, entao ficam "opacas". Alguns navegadores (Chrome) contam ~7 MB de cota
// por imagem opaca. Medimos isso na 1a imagem: se inchar, nao guardamos (o cache normal do navegador continua,
// pois o servidor manda as imagens com validade de 1 ano).
let novos = 0, modo = null;  // 'guardar' | 'nao'
async function decidir() {
  if (modo) return modo;
  const f = await caches.open('flags');
  modo = (await f.match('./sem-guardar-tiles')) ? 'nao' : null;
  return modo;
}
async function tile(req) {
  const c = await caches.open(TILES);
  const hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if ((r.ok || r.type === 'opaque') && await decidir() !== 'nao') {
    try {
      if (!modo && self.navigator.storage && self.navigator.storage.estimate) {
        const a = await self.navigator.storage.estimate();
        await c.put(req.url, r.clone());
        const b = await self.navigator.storage.estimate();
        if (b.usage - a.usage > 2e6) {  // inchou: desliga e limpa
          modo = 'nao';
          await caches.delete(TILES);
          await (await caches.open('flags')).put('./sem-guardar-tiles', new Response('1'));
        } else modo = 'guardar';
      } else {
        await c.put(req.url, r.clone());
        if (++novos % 200 === 0) {  // limita o espaco: apaga as mais antigas
          const ks = await c.keys();
          for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]);
        }
      }
    } catch (_) { /* sem espaco: so nao guarda */ }
  }
  return r;
}

async function app(req) {
  const c = await caches.open(VERSAO);
  const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await c.match('./') : null);
  if (hit) return hit;
  return fetch(req);
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.hostname === 'tile.gta6map.io') e.respondWith(tile(req));
  else if (u.origin === self.location.origin) e.respondWith(app(req));
});
