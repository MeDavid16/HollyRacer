// Track + theme definitions for Holly Wu Race Game
window.TRACKS = [
  // ---------------- JAPAN CUP ----------------
  {
    id: 'sakura', cup: 0, name: 'Sakura Shrine Circuit', sub: 'Cherry blossoms, torii gates and a very calm koi pond',
    pts: [[0,0],[160,-10],[260,40],[280,140],[200,200],[120,170],[60,230],[-60,220],[-120,140],[-100,40]],
    width: 24,
    theme: {
      sky: ['#5ea8ff', '#cfe8ff', '#f4f0ff'], fog: '#e8eefc', fogDensity: 0.0016,
      sun: { c: '#fff3e0', i: 3.2, el: 0.9, az: 0.6 }, hemi: ['#cfe2ff', '#5d7a3a', 0.9],
      ground: 'grass', groundC: '#6fa64a', road: '#4a4d55', curb: ['#d6262c', '#ffffff'], wall: '#b3242a', wallType: 'wood',
      props: [['sakura', 0.55], ['pine', 0.15], ['stoneLantern', 0.12], ['house', 0.1], ['rock', 0.08]],
      landmarks: [{ type: 'pagoda', t: 0.33, side: 1, d: 70 }, { type: 'fuji', far: true, ang: 2.2 }],
      toriiOver: [0.08, 0.14, 0.2, 0.6, 0.66],
      water: [{ t: 0.82, side: -1, d: 70, r: 45 }],
      weather: 'petals', exposure: 1.0,
    },
    hazards: [{ type: 'wobblers', kind: 'daruma', t: 0.29, n: 4 }, { type: 'wobblers', kind: 'daruma', t: 0.72, n: 3 }],
    music: { scale: 'yo', root: 50, bpm: 132, lead: 'shaku', seed: 11 }
  },
  {
    id: 'shibuya', cup: 0, name: 'Shibuya Neon Scramble', sub: 'Mind the railway crossing. The trains run exactly on time.',
    pts: [[0,0],[200,0],[240,40],[240,160],[200,200],[100,200],[80,120],[0,120],[-40,200],[-140,200],[-180,160],[-180,40],[-140,0]],
    width: 24,
    theme: {
      sky: ['#05030f', '#2a1850', '#4a2a6a'], fog: '#241640', fogDensity: 0.0032, night: true, stars: true,
      sun: { c: '#9fb4ff', i: 0.6, el: 0.8, az: 2.0 }, hemi: ['#5a4aa0', '#201830', 0.6],
      ground: 'city', groundC: '#2a2a33', road: '#26262e', wet: true, curb: ['#ffcc00', '#222'], wall: '#444', wallType: 'rail',
      props: [['building', 0.6], ['neonSign', 0.25], ['vending', 0.1], ['streetLamp', 0.05]],
      landmarks: [{ type: 'screens', t: 0.05, side: 1, d: 46 }, { type: 'screens', t: 0.52, side: -1, d: 46 }],
      gateOver: [{ t: 0.3, text: 'スクランブル', c: '#ff3fa4' }, { t: 0.78, text: 'SHIBUYA', c: '#3fe0ff' }, { t: 0.93, text: 'HOLLY WU LIVE', c: '#ffd23f' }],
      weather: null, exposure: 1.15,
    },
    hazards: [{ type: 'train', t: 0.42, kind: 'commuter' }, { type: 'wobblers', kind: 'cone', t: 0.55, n: 6 }, { type: 'puddles', at: [0.24, 0.7, 0.93] }],
    music: { scale: 'in', root: 45, bpm: 146, lead: 'synthkoto', seed: 22 }
  },
  {
    id: 'fuji', cup: 0, name: 'Fuji Five Lakes', sub: 'Sweeping highland straights under the big mountain',
    pts: [[0,0],[150,-60],[320,-40],[400,60],[360,180],[220,220],[120,160],[40,240],[-100,220],[-160,100],[-100,20]],
    width: 26,
    theme: {
      sky: ['#2f7fe0', '#a9d4ff', '#e9f4ff'], fog: '#dbe9f7', fogDensity: 0.0011,
      sun: { c: '#ffffff', i: 3.4, el: 1.0, az: 1.2 }, hemi: ['#d0e6ff', '#4a6b35', 1.0],
      ground: 'grass', groundC: '#5f9440', road: '#4d5058', curb: ['#ffffff', '#2a6cd6'], wall: '#ddd', wallType: 'rail',
      props: [['pine', 0.5], ['house', 0.12], ['rock', 0.18], ['bush', 0.2]],
      landmarks: [{ type: 'fuji', far: true, ang: 1.6, big: true }, { type: 'pagoda', t: 0.62, side: 1, d: 80 }],
      water: [{ t: 0.15, side: 1, d: 110, r: 80 }, { t: 0.52, side: -1, d: 95, r: 60 }],
      weather: null, exposure: 1.0,
    },
    hazards: [{ type: 'train', t: 0.75, kind: 'bullet' }, { type: 'geyser', t: 0.28, lat: -0.3 }, { type: 'geyser', t: 0.52, lat: 0.35 }, { type: 'wobblers', kind: 'daruma', t: 0.67, n: 3 }],
    music: { scale: 'yo', root: 48, bpm: 138, lead: 'shaku', seed: 33 }
  },
  {
    id: 'kyoto', cup: 0, name: 'Kyoto Bamboo Grove', sub: 'Twisty lantern-lit dusk run. The deer have right of way.',
    pts: [[0,0],[120,-30],[200,30],[160,110],[220,180],[140,250],[40,200],[-20,260],[-120,220],[-100,130],[-160,60],[-90,0]],
    width: 22,
    theme: {
      sky: ['#2b2350', '#e0785a', '#ffc68a'], fog: '#c98a6a', fogDensity: 0.0026,
      sun: { c: '#ffb070', i: 2.2, el: 0.25, az: 3.6 }, hemi: ['#ffb38a', '#3a4a2a', 0.8],
      ground: 'moss', groundC: '#4f6e34', road: '#5a5148', curb: ['#8a2a1a', '#e8d8b0'], wall: '#7a5a3a', wallType: 'bamboo',
      props: [['bamboo', 0.55], ['maple', 0.2], ['stoneLantern', 0.15], ['house', 0.1]],
      landmarks: [{ type: 'pagoda', t: 0.45, side: -1, d: 60 }, { type: 'pagoda', t: 0.9, side: 1, d: 75 }],
      toriiOver: [0.24, 0.26, 0.28, 0.30, 0.32, 0.34],
      weather: 'fireflies', exposure: 1.05,
    },
    hazards: [{ type: 'deer', t: 0.62 }, { type: 'deer', t: 0.12 }, { type: 'wobblers', kind: 'stoneLantern', t: 0.45, n: 4 }],
    music: { scale: 'in', root: 47, bpm: 128, lead: 'koto', seed: 44 }
  },
  {
    id: 'osaka', cup: 0, name: 'Osaka Rush Hour', sub: 'Castle views, canal neon, and the 8:15 express',
    pts: [[0,0],[180,0],[260,-60],[340,0],[320,120],[200,140],[160,220],[40,240],[-60,180],[-40,80],[-120,40],[-80,-20]],
    width: 24,
    theme: {
      sky: ['#1a1440', '#c0507a', '#ff9a6a'], fog: '#6a3a5a', fogDensity: 0.0022, night: false,
      sun: { c: '#ff9a70', i: 1.8, el: 0.18, az: 0.4 }, hemi: ['#ff9aa0', '#2a2030', 0.75],
      ground: 'city', groundC: '#3a3438', road: '#2e2e36', wet: true, curb: ['#ff3040', '#fff'], wall: '#555', wallType: 'rail',
      props: [['building', 0.5], ['neonSign', 0.3], ['paperLantern', 0.15], ['vending', 0.05]],
      landmarks: [{ type: 'castle', t: 0.2, side: -1, d: 95 }],
      water: [{ t: 0.62, side: 1, d: 60, r: 40 }],
      gateOver: [{ t: 0.55, text: 'たこ焼き', c: '#ff7a00' }, { t: 0.9, text: '道頓堀', c: '#ff2a6a' }],
      weather: null, exposure: 1.1,
    },
    hazards: [{ type: 'train', t: 0.35, kind: 'rush' }, { type: 'train', t: 0.83, kind: 'commuter' }, { type: 'roll', kind: 'takoyaki', t: 0.52 }, { type: 'wobblers', kind: 'cone', t: 0.7, n: 5 }],
    music: { scale: 'in', root: 50, bpm: 150, lead: 'shaku', seed: 55 }
  },
  // ---------------- TAIWAN CUP ----------------
  {
    id: 'shilin', cup: 1, name: 'Shilin Night Market', sub: 'Snack stalls, scooter swarms and a garbage truck that plays Für Elise',
    pts: [[0,0],[160,0],[220,60],[180,140],[220,220],[120,260],[0,220],[-80,260],[-160,200],[-140,100],[-60,60]],
    width: 24,
    theme: {
      sky: ['#05060f', '#1d1a3a', '#3a2440'], fog: '#2a1a2a', fogDensity: 0.003, night: true, stars: true,
      sun: { c: '#8aa0ff', i: 0.5, el: 0.9, az: 1.0 }, hemi: ['#6a4a80', '#201820', 0.6],
      ground: 'city', groundC: '#2e2a2a', road: '#2a2a30', wet: true, curb: ['#ff2a2a', '#ffd23f'], wall: '#3a3a3a', wallType: 'rail',
      props: [['stall', 0.5], ['paperLantern', 0.2], ['building', 0.2], ['scooterParked', 0.1]],
      landmarks: [{ type: 'temple', t: 0.38, side: 1, d: 70 }],
      gateOver: [{ t: 0.05, text: '士林夜市', c: '#ff3a3a' }, { t: 0.5, text: '珍珠奶茶', c: '#ffcf3a' }],
      weather: null, exposure: 1.15,
    },
    hazards: [{ type: 'scooters', t: 0.27 }, { type: 'scooters', t: 0.7 }, { type: 'truck' }, { type: 'wobblers', kind: 'mahjong', t: 0.56, n: 4 }, { type: 'roll', kind: 'cart', t: 0.46 }],
    music: { scale: 'penta', root: 48, bpm: 140, lead: 'erhu', seed: 66 }
  },
  {
    id: 'taipei', cup: 1, name: 'Taipei 101 Skyline', sub: 'A summer thunderstorm rolls over the towers. Scooters do not care.',
    pts: [[0,0],[240,0],[300,80],[260,180],[140,180],[100,120],[20,180],[-80,180],[-140,100],[-100,20]],
    width: 26,
    theme: {
      sky: ['#2a3442', '#6a7280', '#8a9098'], fog: '#5e6672', fogDensity: 0.0026,
      sun: { c: '#c8d0e0', i: 1.6, el: 0.6, az: 5.2 }, hemi: ['#a8b4c8', '#3a3a40', 1.0],
      ground: 'city', groundC: '#3a3a40', road: '#34343c', wet: true, curb: ['#ffffff', '#2a8a4a'], wall: '#888', wallType: 'rail',
      props: [['building', 0.6], ['palm', 0.2], ['streetLamp', 0.1], ['scooterParked', 0.1]],
      landmarks: [{ type: 'tower101', t: 0.6, side: 1, d: 130 }],
      gateOver: [{ t: 0.85, text: 'TAIPEI', c: '#3affc0' }, { t: 0.4, text: 'HOLLY WU 加油', c: '#ff7ab0' }],
      weather: null, exposure: 1.0,
    },
    hazards: [{ type: 'scooters', t: 0.15 }, { type: 'scooters', t: 0.5 }, { type: 'truck' }, { type: 'puddles', at: [0.08, 0.3, 0.55, 0.72, 0.93] }, { type: 'wobblers', kind: 'cone', t: 0.33, n: 5 }],
    music: { scale: 'penta', root: 50, bpm: 144, lead: 'erhu', seed: 77 }
  },
  {
    id: 'jiufen', cup: 1, name: 'Jiufen Lantern Hills', sub: 'Rainy switchbacks through a thousand red lanterns',
    pts: [[0,0],[140,-20],[185,55],[70,80],[35,130],[90,178],[185,180],[225,250],[100,305],[-40,275],[-85,185],[-25,125],[-125,75],[-95,0]],
    width: 22,
    theme: {
      sky: ['#0c0e1c', '#2a2a40', '#40384a'], fog: '#2a2430', fogDensity: 0.0034, night: true,
      sun: { c: '#9aa8ff', i: 0.5, el: 0.9, az: 1.0 }, hemi: ['#806070', '#202020', 0.65],
      ground: 'stone', groundC: '#3a3632', road: '#3a3634', wet: true, curb: ['#c0202a', '#e8d090'], wall: '#5a4a3a', wallType: 'wood',
      props: [['teahouse', 0.4], ['paperLantern', 0.35], ['palm', 0.1], ['rock', 0.15]],
      landmarks: [{ type: 'skyLanterns' }, { type: 'temple', t: 0.75, side: -1, d: 60 }],
      gateOver: [{ t: 0.2, text: '九份', c: '#ff4a2a' }, { t: 0.62, text: '荷莉茶屋', c: '#ffb03a' }],
      weather: 'rain', exposure: 1.2,
    },
    hazards: [{ type: 'truck' }, { type: 'wobblers', kind: 'lantern', t: 0.33, n: 7 }, { type: 'puddles', at: [0.12, 0.5, 0.78] }],
    music: { scale: 'minpenta', root: 45, bpm: 132, lead: 'erhu', seed: 88 }
  },
  {
    id: 'sunmoon', cup: 1, name: 'Sun Moon Lake', sub: 'A fast lakeside loop past tea terraces and a hilltop pagoda',
    pts: [[0,0],[150,-40],[280,0],[340,110],[300,220],[170,260],[40,240],[-60,170],[-80,60]],
    width: 26,
    theme: {
      sky: ['#2a86e0', '#b0dcff', '#f0f8ff'], fog: '#d6ecf6', fogDensity: 0.0012,
      sun: { c: '#fff6e0', i: 3.3, el: 0.85, az: 2.6 }, hemi: ['#cfe8ff', '#3f6a30', 1.0],
      ground: 'grass', groundC: '#5a9a42', road: '#50535a', curb: ['#e8442a', '#ffffff'], wall: '#d8d8d8', wallType: 'rail',
      props: [['teaBush', 0.4], ['palm', 0.25], ['pine', 0.15], ['rock', 0.1], ['bush', 0.1]],
      landmarks: [{ type: 'pagoda', t: 0.4, side: 1, d: 90, taiwan: true }],
      water: [{ center: true, r: 1 }],
      weather: null, exposure: 1.0,
    },
    hazards: [{ type: 'scooters', t: 0.6 }, { type: 'roll', kind: 'duck', t: 0.25 }, { type: 'roll', kind: 'duck', t: 0.78 }],
    music: { scale: 'penta', root: 52, bpm: 136, lead: 'erhu', seed: 99 }
  },
  {
    id: 'taroko', cup: 1, name: 'Taroko Gorge', sub: 'Marble canyon walls, red bridges and one determined garbage truck',
    pts: [[0,0],[120,40],[240,20],[340,80],[380,180],[300,260],[180,230],[80,280],[-40,250],[-80,150],[-20,90],[-100,40]],
    width: 24,
    theme: {
      sky: ['#3a8ae8', '#bfe0ff', '#f0f6fa'], fog: '#cfdde6', fogDensity: 0.0015,
      sun: { c: '#ffffff', i: 3.2, el: 0.95, az: 0.8 }, hemi: ['#dbe8ff', '#5a5a50', 1.0],
      ground: 'river', groundC: '#7a8a80', road: '#55575c', curb: ['#c8202a', '#ffffff'], wall: '#c8c8c0', wallType: 'stone',
      props: [['cliff', 0.55], ['pine', 0.2], ['rock', 0.25]],
      landmarks: [],
      archOver: [0.1, 0.35, 0.58, 0.8],
      weather: null, exposure: 1.0,
    },
    hazards: [{ type: 'truck' }, { type: 'scooters', t: 0.45 }, { type: 'rockfall', t: 0.2, t2: 0.28 }, { type: 'rockfall', t: 0.68, t2: 0.76 }],
    music: { scale: 'minpenta', root: 47, bpm: 148, lead: 'erhu', seed: 111 }
  },
  // ---------------- KOREA CUP ----------------
  {
    id: 'seoul', cup: 2, name: 'Seoul Neon Hills', sub: 'Namsan Tower glows over a rainy night of fried-chicken signs and delivery bikes',
    pts: [[-26,171],[-136,156],[-162,47],[-155,-47],[-114,-136],[-30,-228],[109,-237],[132,-85],[79,0],[203,135],[98,223]], width: 24,
    theme: {
      sky: ['#060818', '#24204a', '#3a2a50'], fog: '#221a38', fogDensity: 0.003, night: true, stars: true,
      sun: { c: '#9ab0ff', i: 0.5, el: 0.9, az: 2.4 }, hemi: ['#5a4a90', '#1a1828', 0.6],
      ground: 'city', groundC: '#2a2a32', road: '#28282e', wet: true, curb: ['#2a6ad8', '#ffffff'], wall: '#444', wallType: 'rail',
      props: [['building', 0.55], ['neonSign', 0.3], ['streetLamp', 0.08], ['scooterParked', 0.07]],
      landmarks: [{ type: 'seoulTower', t: 0.35, side: 1, d: 140 }, { type: 'screens', t: 0.75, side: -1, d: 46 }],
      gateOver: [{ t: 0.1, text: '서울', c: '#3fe0ff' }, { t: 0.55, text: '홀리 화이팅', c: '#ff7ab0' }],
      exposure: 1.15,
    },
    hazards: [{ type: 'scooters', t: 0.22 }, { type: 'scooters', t: 0.66 }, { type: 'train', t: 0.45, kind: 'subway' }, { type: 'puddles', at: [0.15, 0.5, 0.85] }],
    music: { scale: 'minpenta', root: 46, bpm: 150, lead: 'synth', seed: 201 }
  },
  {
    id: 'gyeongbok', cup: 2, name: 'Gyeongbokgung Palace', sub: 'Golden ginkgo leaves, hanok roofs and rows of kimchi jars',
    pts: [[-39,143],[-146,139],[-176,55],[-140,-12],[-132,-63],[-108,-118],[-64,-224],[60,-222],[93,-89],[117,-36],[169,14],[168,80],[149,163],[49,169]], width: 24,
    theme: {
      sky: ['#3a7ad8', '#bcdcf4', '#f4f0e8'], fog: '#e8e4dc', fogDensity: 0.0014,
      sun: { c: '#fff0d0', i: 3.0, el: 0.7, az: 1.0 }, hemi: ['#d8e4f4', '#6a6a3a', 0.9],
      ground: 'stone', groundC: '#a89a84', road: '#4c4c52', curb: ['#c8202a', '#1a4ad8'], wall: '#8a3a2a', wallType: 'wood',
      props: [['hanok', 0.45], ['ginkgo', 0.35], ['pine', 0.12], ['rock', 0.08]],
      landmarks: [{ type: 'gwanghwamun', t: 0.5, side: 1, d: 60 }, { type: 'krTemple', t: 0.12, side: -1, d: 60 }],
      gateOver: [{ t: 0.3, text: '경복궁', c: '#ffd23f' }], archOver: [0.7, 0.85],
      exposure: 1.0,
    },
    hazards: [{ type: 'wobblers', kind: 'onggi', t: 0.2, n: 6 }, { type: 'wobblers', kind: 'onggi', t: 0.62, n: 5 }, { type: 'roll', kind: 'cart', t: 0.4 }],
    music: { scale: 'penta', root: 50, bpm: 126, lead: 'haegeum', seed: 202 }
  },
  {
    id: 'busan', cup: 2, name: 'Busan Gwangan Coast', sub: 'A sunset sprint along the beach beneath the glowing Gwangan Bridge',
    pts: [[-96,289],[-126,147],[-113,49],[-167,-28],[-135,-132],[-52,-180],[35,-268],[137,-246],[137,-104],[135,-18],[137,70],[91,157],[18,264]], width: 26,
    theme: {
      sky: ['#2a2a6a', '#f08a6a', '#ffd0a0'], fog: '#e0a088', fogDensity: 0.0016,
      sun: { c: '#ffa070', i: 2.4, el: 0.16, az: 4.0 }, hemi: ['#ffb8a0', '#3a3a50', 0.85],
      ground: 'sand', groundC: '#d8c49a', road: '#3e3e46', curb: ['#ffffff', '#2a6ad8'], wall: '#d8d8d8', wallType: 'rail',
      props: [['building', 0.35], ['palm', 0.2], ['stall', 0.25], ['streetLamp', 0.1], ['rock', 0.1]],
      landmarks: [{ type: 'gwangan', far: true }],
      water: [{ t: 0.3, side: 1, d: 120, r: 95 }, { t: 0.75, side: -1, d: 100, r: 70 }],
      gateOver: [{ t: 0.08, text: '부산', c: '#ff8a3a' }, { t: 0.58, text: '어묵 HOLLY', c: '#ffd23f' }],
      exposure: 1.05,
    },
    hazards: [{ type: 'roll', kind: 'cart', t: 0.25 }, { type: 'wobblers', kind: 'cone', t: 0.48, n: 6 }, { type: 'scooters', t: 0.82 }],
    music: { scale: 'penta', root: 48, bpm: 142, lead: 'piri', seed: 203 }
  },
  {
    id: 'jeju', cup: 2, name: 'Jeju Volcanic Island', sub: 'Black lava-stone walls, tangerine orchards and stern stone grandfathers',
    pts: [[-254,52],[-267,-54],[-160,-154],[1,-113],[148,-170],[182,-76],[189,-2],[266,129],[74,168],[-58,136],[-122,84]], width: 24,
    theme: {
      sky: ['#2a8ae8', '#b8e0ff', '#f0f8ff'], fog: '#d8ecf4', fogDensity: 0.0012,
      sun: { c: '#ffffff', i: 3.2, el: 0.85, az: 2.0 }, hemi: ['#d0e8ff', '#3a4a2a', 1.0],
      ground: 'grass', groundC: '#5a8a3a', road: '#3a3a40', curb: ['#ff8a1a', '#ffffff'], wall: '#2a2a2e', wallType: 'stone',
      props: [['tangerine', 0.4], ['lavaWall', 0.25], ['palm', 0.1], ['rock', 0.15], ['bush', 0.1]],
      landmarks: [{ type: 'hallasan', far: true, ang: 0.8 }],
      water: [{ t: 0.55, side: -1, d: 110, r: 80 }],
      exposure: 1.0,
    },
    hazards: [{ type: 'wobblers', kind: 'hareubang', t: 0.3, n: 4 }, { type: 'roll', kind: 'tangerine', t: 0.6 }, { type: 'wobblers', kind: 'hareubang', t: 0.85, n: 3 }],
    music: { scale: 'yo', root: 52, bpm: 136, lead: 'gayageum', seed: 204 }
  },
  {
    id: 'seorak', cup: 2, name: 'Seoraksan Winter Pass', sub: 'Snowy switchbacks past a painted mountain temple. Mind the ice.',
    pts: [[172,36],[94,114],[44,196],[-36,287],[-93,194],[-138,124],[-100,16],[-81,-51],[-108,-235],[-12,-300],[61,-210],[80,-111],[117,-60]], width: 22,
    theme: {
      sky: ['#5a7aa0', '#c8d4e0', '#eef2f6'], fog: '#dfe6ee', fogDensity: 0.0022,
      sun: { c: '#e8f0ff', i: 2.2, el: 0.45, az: 3.0 }, hemi: ['#e0e8f4', '#9aa0aa', 1.0],
      ground: 'snow', groundC: '#eef2f6', road: '#46484e', wet: true, curb: ['#c8202a', '#ffffff'], wall: '#7a5a3a', wallType: 'wood',
      props: [['snowPine', 0.6], ['rock', 0.2], ['hanok', 0.1], ['stoneLantern', 0.1]],
      landmarks: [{ type: 'krTemple', t: 0.4, side: -1, d: 70 }],
      archOver: [0.15, 0.6],
      exposure: 0.95,
    },
    hazards: [{ type: 'puddles', kind: 'ice', at: [0.1, 0.32, 0.55, 0.78, 0.92] }, { type: 'rockfall', t: 0.2, t2: 0.3 }, { type: 'roll', kind: 'snowball', t: 0.7 }],
    music: { scale: 'minpenta', root: 45, bpm: 132, lead: 'haegeum', seed: 205 }
  },
  // ---------------- SINGAPORE CUP ----------------
  {
    id: 'marina', cup: 3, name: 'Marina Bay Night Circuit', sub: 'A floodlit street race beneath Marina Bay Sands and the Singapore Flyer',
    pts: [[-158,296],[-158,121],[-122,-2],[-92,-134],[19,-306],[119,-222],[165,-126],[188,2],[58,84],[-18,286]], width: 26,
    theme: {
      sky: ['#04060f', '#1a1a3a', '#2a2240'], fog: '#1a1830', fogDensity: 0.0024, night: true, stars: true,
      sun: { c: '#a8b8ff', i: 0.6, el: 0.9, az: 1.4 }, hemi: ['#5a5a9a', '#181828', 0.65],
      ground: 'city', groundC: '#2a2a30', road: '#26262c', curb: ['#ef3340', '#ffffff'], wall: '#d8d8e0', wallType: 'rail',
      props: [['building', 0.55], ['streetLamp', 0.25], ['palm', 0.2]],
      landmarks: [{ type: 'mbs', t: 0.3, side: 1, d: 150 }, { type: 'flyer', t: 0.65, side: -1, d: 120 }, { type: 'merlion', t: 0.9, side: 1, d: 60 }],
      water: [{ t: 0.4, side: 1, d: 85, r: 60 }],
      gateOver: [{ t: 0.05, text: 'MARINA BAY', c: '#3fe0ff' }, { t: 0.5, text: 'HOLLY GP', c: '#ff7ab0' }],
      exposure: 1.15,
    },
    hazards: [{ type: 'wobblers', kind: 'cone', t: 0.2, n: 6 }, { type: 'train', t: 0.75, kind: 'mrt' }, { type: 'puddles', at: [0.35, 0.6] }],
    music: { scale: 'major', root: 50, bpm: 154, lead: 'synth', seed: 301 }
  },
  {
    id: 'gardens', cup: 3, name: 'Gardens by the Bay', sub: 'Glowing Supertrees, glass flower domes and a sudden tropical downpour',
    pts: [[37,-260],[74,-149],[126,-96],[122,17],[103,140],[53,300],[-37,262],[-74,150],[-124,95],[-122,-17],[-104,-140],[-54,-301]], width: 24,
    theme: {
      sky: ['#101838', '#4a3a6a', '#6a4a70'], fog: '#3a2a48', fogDensity: 0.0024, night: true,
      sun: { c: '#c0a8ff', i: 0.7, el: 0.5, az: 4.0 }, hemi: ['#7a6aa0', '#203020', 0.7],
      ground: 'moss', groundC: '#3a6a34', road: '#30323a', wet: true, curb: ['#ff3fa4', '#ffffff'], wall: '#3a3a3a', wallType: 'rail',
      props: [['palm', 0.35], ['bush', 0.3], ['orchid', 0.25], ['streetLamp', 0.1]],
      landmarks: [{ type: 'supertrees', t: 0.25, side: 1, d: 70 }, { type: 'domes', t: 0.6, side: -1, d: 80 }, { type: 'mbs', t: 0.85, side: 1, d: 180 }],
      water: [{ t: 0.45, side: 1, d: 90, r: 55 }],
      exposure: 1.2,
    },
    hazards: [{ type: 'roll', kind: 'durian', t: 0.4 }, { type: 'wobblers', kind: 'durian', t: 0.7, n: 4 }, { type: 'puddles', at: [0.15, 0.55, 0.88] }],
    music: { scale: 'penta', root: 53, bpm: 128, lead: 'gamelan', seed: 302 }
  },
  {
    id: 'chinatown', cup: 3, name: 'Chinatown Hawker Lanes', sub: 'Pastel shophouses, red lanterns and the smell of chilli crab',
    pts: [[-192,62],[-253,8],[-184,-70],[-58,-99],[30,-101],[104,-100],[176,-85],[223,-40],[171,24],[117,90],[15,154],[-65,99],[-84,57]], width: 22,
    theme: {
      sky: ['#2a4a8a', '#f0b080', '#ffe0b0'], fog: '#e8b890', fogDensity: 0.002,
      sun: { c: '#ffc890', i: 2.4, el: 0.25, az: 5.0 }, hemi: ['#ffd8b0', '#4a3a30', 0.85],
      ground: 'city', groundC: '#8a7a6a', road: '#44444a', curb: ['#ef3340', '#ffd23f'], wall: '#8a2a2a', wallType: 'wood',
      props: [['shophouse', 0.55], ['stall', 0.25], ['paperLantern', 0.2]],
      landmarks: [{ type: 'temple', t: 0.45, side: 1, d: 60 }],
      gateOver: [{ t: 0.15, text: '牛车水', c: '#ff3a3a' }, { t: 0.6, text: 'HAWKER', c: '#ffd23f' }, { t: 0.85, text: "HOLLY'S KOPI", c: '#ff7ab0' }],
      exposure: 1.05,
    },
    hazards: [{ type: 'roll', kind: 'cart', t: 0.3 }, { type: 'wobblers', kind: 'lantern', t: 0.55, n: 6 }, { type: 'scooters', t: 0.78 }],
    music: { scale: 'penta', root: 47, bpm: 140, lead: 'erhu', seed: 303 }
  },
  {
    id: 'sentosa', cup: 3, name: 'Sentosa Beach Run', sub: 'Palm-lined beaches, the giant Merlion and rolling coconuts',
    pts: [[-234,233],[-268,131],[-187,5],[-132,-91],[-33,-127],[51,-188],[171,-235],[233,-167],[262,-69],[161,43],[73,108],[-6,172],[-92,187]], width: 26,
    theme: {
      sky: ['#1a7ae8', '#a8dcff', '#f0faff'], fog: '#d0ecf8', fogDensity: 0.0011,
      sun: { c: '#fffae0', i: 3.4, el: 1.0, az: 0.5 }, hemi: ['#d0ecff', '#8a7a4a', 1.0],
      ground: 'sand', groundC: '#e8d8a8', road: '#4a4c52', curb: ['#ef3340', '#ffffff'], wall: '#f0f0f0', wallType: 'rail',
      props: [['palm', 0.55], ['bush', 0.15], ['beachHut', 0.2], ['rock', 0.1]],
      landmarks: [{ type: 'merlion', t: 0.4, side: 1, d: 70, big: true }],
      water: [{ t: 0.15, side: -1, d: 120, r: 100 }, { t: 0.65, side: 1, d: 110, r: 90 }],
      exposure: 1.0,
    },
    hazards: [{ type: 'roll', kind: 'coconut', t: 0.25 }, { type: 'roll', kind: 'coconut', t: 0.75 }, { type: 'wobblers', kind: 'durian', t: 0.5, n: 4 }],
    music: { scale: 'major', root: 52, bpm: 138, lead: 'rondalla', seed: 304 }
  },
  {
    id: 'jewel', cup: 3, name: 'Jewel Rain Vortex', sub: 'Race round the world’s tallest indoor waterfall as a monsoon storm rolls in',
    pts: [[-178,-38],[-152,-118],[-63,-152],[42,-198],[184,-174],[146,-36],[99,21],[159,124],[93,226],[-41,191],[-119,113],[-169,42]], width: 24,
    theme: {
      sky: ['#2a3442', '#5e6a78', '#7a8490'], fog: '#5a6470', fogDensity: 0.0026,
      sun: { c: '#c8d4e0', i: 1.6, el: 0.6, az: 2.2 }, hemi: ['#a8b8c8', '#2a3a2a', 1.0],
      ground: 'moss', groundC: '#3a6a34', road: '#36363e', wet: true, curb: ['#3fe0ff', '#ffffff'], wall: '#8a8a90', wallType: 'rail',
      props: [['palm', 0.3], ['bush', 0.3], ['orchid', 0.2], ['building', 0.2]],
      landmarks: [{ type: 'vortex', t: 0.5, side: 1, d: 90 }],
      water: [{ t: 0.2, side: -1, d: 100, r: 60 }],
      exposure: 1.1,
    },
    hazards: [{ type: 'train', t: 0.35, kind: 'skytrain' }, { type: 'puddles', at: [0.1, 0.3, 0.6, 0.85] }, { type: 'wobblers', kind: 'cone', t: 0.7, n: 5 }],
    music: { scale: 'minpenta', root: 49, bpm: 146, lead: 'synth', seed: 305 }
  },
  // ---------------- PHILIPPINES CUP ----------------
  {
    id: 'manila', cup: 4, name: 'Manila Jeepney Rush', sub: 'Chrome jeepneys, tricycles and sari-sari stores at golden hour',
    pts: [[-170,106],[-176,20],[-158,-55],[-139,-139],[-58,-172],[10,-81],[75,-116],[231,-144],[227,-26],[156,54],[104,105],[36,106],[-20,158],[-118,183]], width: 24,
    theme: {
      sky: ['#2a3a7a', '#f0a060', '#ffd890'], fog: '#e0a070', fogDensity: 0.0019,
      sun: { c: '#ffb870', i: 2.5, el: 0.2, az: 4.6 }, hemi: ['#ffc8a0', '#3a3a40', 0.85],
      ground: 'city', groundC: '#5a5450', road: '#3a3a40', curb: ['#0038a8', '#ffffff'], wall: '#999', wallType: 'rail',
      props: [['building', 0.35], ['sarisari', 0.3], ['jeepneyParked', 0.15], ['palm', 0.1], ['streetLamp', 0.1]],
      landmarks: [{ type: 'church', t: 0.55, side: 1, d: 70 }],
      gateOver: [{ t: 0.1, text: 'MABUHAY!', c: '#fcd116' }, { t: 0.6, text: 'HOLLY ♥ MNL', c: '#ff7ab0' }],
      exposure: 1.05,
    },
    hazards: [{ type: 'roll', kind: 'jeepney', t: 0.25 }, { type: 'roll', kind: 'jeepney', t: 0.72 }, { type: 'scooters', t: 0.45, kind: 'tricycle' }, { type: 'train', t: 0.9, kind: 'lrt' }],
    music: { scale: 'major', root: 48, bpm: 148, lead: 'rondalla', seed: 401 }
  },
  {
    id: 'intramuros', cup: 4, name: 'Intramuros Parol Festival', sub: 'Old stone walls, a baroque church and glowing Christmas star lanterns',
    pts: [[-238,21],[-215,-63],[-138,-117],[-68,-180],[34,-178],[96,-116],[132,-65],[166,-15],[221,64],[194,164],[68,179],[-26,136],[-80,96],[-147,72]], width: 24,
    theme: {
      sky: ['#0a0c20', '#2a2050', '#4a2a50'], fog: '#2a2038', fogDensity: 0.0026, night: true, stars: true,
      sun: { c: '#a0a8ff', i: 0.5, el: 0.9, az: 1.0 }, hemi: ['#6a5090', '#201818', 0.65],
      ground: 'stone', groundC: '#6a5a4a', road: '#3a3634', curb: ['#ce1126', '#fcd116'], wall: '#8a7a6a', wallType: 'stone',
      props: [['parol', 0.35], ['colonial', 0.35], ['palm', 0.15], ['paperLantern', 0.15]],
      landmarks: [{ type: 'church', t: 0.3, side: -1, d: 70 }, { type: 'church', t: 0.8, side: 1, d: 90 }],
      gateOver: [{ t: 0.15, text: 'MALIGAYANG PASKO', c: '#fcd116' }, { t: 0.55, text: 'HOLLY WU', c: '#ff7ab0' }],
      exposure: 1.15,
    },
    hazards: [{ type: 'wobblers', kind: 'parol', t: 0.25, n: 6 }, { type: 'roll', kind: 'carabao', t: 0.5 }, { type: 'wobblers', kind: 'parol', t: 0.7, n: 5 }],
    music: { scale: 'major', root: 53, bpm: 132, lead: 'rondalla', seed: 402 }
  },
  {
    id: 'banaue', cup: 4, name: 'Banaue Rice Terraces', sub: 'Misty mountain switchbacks carved through two-thousand-year-old terraces',
    pts: [[144,-130],[170,-69],[201,11],[75,59],[20,84],[-53,182],[-157,199],[-197,125],[-148,27],[-116,-41],[-58,-93],[7,-143],[112,-212]], width: 22,
    theme: {
      sky: ['#4a6a8a', '#b8ccd4', '#e0e8e8'], fog: '#c8d4d4', fogDensity: 0.0026,
      sun: { c: '#f0f4e8', i: 2.2, el: 0.55, az: 1.6 }, hemi: ['#d0dcd8', '#3a5a2a', 1.0],
      ground: 'moss', groundC: '#5a9a3a', road: '#4a4640', wet: true, curb: ['#ce1126', '#ffffff'], wall: '#6a5a3a', wallType: 'bamboo',
      props: [['nipaHut', 0.3], ['palm', 0.2], ['bush', 0.2], ['rock', 0.15], ['pine', 0.15]],
      landmarks: [{ type: 'terraces', t: 0.3, side: 1, d: 110 }, { type: 'terraces', t: 0.75, side: -1, d: 110 }],
      exposure: 1.0,
    },
    hazards: [{ type: 'roll', kind: 'carabao', t: 0.2 }, { type: 'rockfall', t: 0.45, t2: 0.55 }, { type: 'puddles', at: [0.35, 0.65, 0.9] }],
    music: { scale: 'pelog', root: 47, bpm: 124, lead: 'kulintang', seed: 403 }
  },
  {
    id: 'mayon', cup: 4, name: 'Mayon Volcano Run', sub: 'Lava vents and falling ash beneath the world’s most perfect volcano',
    pts: [[-30,-210],[39,-212],[98,-130],[137,-20],[130,97],[135,269],[45,317],[-34,185],[-87,115],[-102,14],[-192,-143],[-141,-281]], width: 24,
    theme: {
      sky: ['#4a3a4a', '#d08a6a', '#e8c0a0'], fog: '#b88a78', fogDensity: 0.0018,
      sun: { c: '#ffb890', i: 2.2, el: 0.35, az: 0.6 }, hemi: ['#e8b8a0', '#3a3028', 0.9],
      ground: 'river', groundC: '#5a5048', road: '#3a3634', curb: ['#ce1126', '#fcd116'], wall: '#3a3430', wallType: 'stone',
      props: [['palm', 0.45], ['nipaHut', 0.2], ['rock', 0.25], ['bush', 0.1]],
      landmarks: [{ type: 'mayon', far: true, ang: 1.2 }],
      exposure: 1.05,
    },
    hazards: [{ type: 'geyser', kind: 'lava', t: 0.2, lat: -0.3 }, { type: 'geyser', kind: 'lava', t: 0.45, lat: 0.3 }, { type: 'geyser', kind: 'lava', t: 0.7, lat: 0 }, { type: 'rockfall', t: 0.85, t2: 0.95 }],
    music: { scale: 'pelog', root: 45, bpm: 150, lead: 'kulintang', seed: 404 }
  },
  {
    id: 'chocolate', cup: 4, name: 'Chocolate Hills Bohol', sub: 'A sunny roller-coaster through 1,200 cocoa-brown hills',
    pts: [[-254,138],[-320,57],[-169,-43],[-64,-78],[7,-182],[95,-152],[199,-153],[296,-106],[212,3],[158,94],[40,125],[-43,126],[-157,169]], width: 26,
    theme: {
      sky: ['#2a7ae0', '#b0dcff', '#f4faff'], fog: '#d8ecf0', fogDensity: 0.0011,
      sun: { c: '#fff8e0', i: 3.3, el: 0.9, az: 2.8 }, hemi: ['#d8ecff', '#5a4a2a', 1.0],
      ground: 'grass', groundC: '#7a9a3a', road: '#4c4c52', curb: ['#0038a8', '#fcd116'], wall: '#e0e0e0', wallType: 'rail',
      props: [['palm', 0.45], ['nipaHut', 0.25], ['bush', 0.2], ['rock', 0.1]],
      landmarks: [{ type: 'chocHills' }],
      exposure: 1.0,
    },
    hazards: [{ type: 'roll', kind: 'coconut', t: 0.3 }, { type: 'roll', kind: 'carabao', t: 0.6 }, { type: 'scooters', t: 0.85, kind: 'tricycle' }],
    music: { scale: 'major', root: 55, bpm: 140, lead: 'kulintang', seed: 405 }
  },

];

window.CUPS = [
  { name: 'Japan Cup', sub: 'Presented by Holly Wu · shrines, neon and bullet trains', color: '#d6262c', tracks: [0, 1, 2, 3, 4] },
  { name: 'Taiwan Cup', sub: 'Presented by Holly Wu · night markets, mountains and boba', color: '#1f6fd6', tracks: [5, 6, 7, 8, 9] },
  { name: 'Korea Cup', sub: 'Presented by Holly Wu · palaces, neon and snowy peaks', color: '#3a3aa8', tracks: [10, 11, 12, 13, 14] },
  { name: 'Singapore Cup', sub: 'Presented by Holly Wu · Supertrees, hawkers and a night circuit', color: '#c02a7a', tracks: [15, 16, 17, 18, 19] },
  { name: 'Philippines Cup', sub: 'Presented by Holly Wu · jeepneys, volcanoes and rice terraces', color: '#e8941a', tracks: [20, 21, 22, 23, 24] },
];

window.RACERS = [
  { id: 'shiba', name: 'Kenji', species: 'Shiba Inu', color: '#e8452a', fur: '#d9883a', fur2: '#fff4e2', kart: 'sushi', kartName: 'Salmon Nigiri GT', spd: 3, acc: 3, han: 3 },
  { id: 'tanuki', name: 'Pon', species: 'Tanuki', color: '#3a6ad8', fur: '#86705a', fur2: '#efe3cf', kart: 'taiyaki', kartName: 'Taiyaki Torpedo', spd: 4, acc: 2, han: 2 },
  { id: 'neko', name: 'Maneki', species: 'Lucky Cat', color: '#d82a3a', fur: '#fbf8f2', fur2: '#ffffff', kart: 'ramen', kartName: 'Tonkotsu Turbo', spd: 2, acc: 4, han: 4 },
  { id: 'kappa', name: 'Kyu', species: 'Kappa', color: '#f0a020', fur: '#5fb35a', fur2: '#cfe8a0', kart: 'watermelon', kartName: 'Suika Speeder', spd: 3, acc: 2, han: 4 },
  { id: 'bear', name: 'Bao', species: 'Formosan Bear', color: '#2aa86a', fur: '#1e1e24', fur2: '#c8a078', kart: 'dumpling', kartName: 'Xiaolongbao Express', spd: 5, acc: 1, han: 2 },
  { id: 'leopard', name: 'Lulu', species: 'Leopard Cat', color: '#8a4ad8', fur: '#c99a5a', fur2: '#fff2d6', kart: 'boba', kartName: 'Boba Bullet', spd: 3, acc: 4, han: 3 },
  { id: 'rabbit', name: 'Momo', species: 'Mochi Rabbit', color: '#ff7aa8', fur: '#fffaf6', fur2: '#ffc6d2', kart: 'mochi', kartName: 'Daifuku Drifter', spd: 2, acc: 5, han: 3 },
  { id: 'tako', name: 'Tako', species: 'Takoyaki Octopus', color: '#ffb020', fur: '#e8503a', fur2: '#ffc8b0', kart: 'takoyaki', kartName: 'Takoyaki Tugboat', spd: 4, acc: 3, han: 2 },
  { id: 'redpanda', name: 'Holly', species: 'Red Panda', color: '#e8283a', fur: '#c8501e', fur2: '#fff4ea', kart: 'holly', kartName: 'Holly Berry Express', spd: 4, acc: 4, han: 4, hidden: true, plate: 'HOLLY' },
];

window.KARTS = [
  { id: 'sushi', name: 'Salmon Nigiri GT', size: 1.0, spd: 0, acc: 0, han: 0, desc: 'Balanced all-rounder' },
  { id: 'taiyaki', name: 'Taiyaki Torpedo', size: 1.05, spd: 1, acc: -1, han: 0, desc: 'Streamlined and quick' },
  { id: 'ramen', name: 'Tonkotsu Turbo', size: 1.14, spd: 1, acc: 0, han: -1, desc: 'Big bowl, big top speed' },
  { id: 'watermelon', name: 'Suika Speeder', size: 1.02, spd: 0, acc: 0, han: 1, desc: 'Grippy in the corners' },
  { id: 'dumpling', name: 'Xiaolongbao Express', size: 1.22, spd: 2, acc: -2, han: -1, desc: 'Heavyweight. Shoves others aside' },
  { id: 'boba', name: 'Boba Bullet', size: 0.9, spd: 0, acc: 1, han: 1, desc: 'Light and nimble' },
  { id: 'mochi', name: 'Daifuku Drifter', size: 0.84, spd: -1, acc: 2, han: 1, desc: 'Tiny, bouncy, fast off the line' },
  { id: 'takoyaki', name: 'Takoyaki Tugboat', size: 1.1, spd: 1, acc: -1, han: 0, desc: 'Sturdy and steady' },
  { id: 'holly', name: 'Holly Berry Express', size: 0.95, spd: 1, acc: 1, han: 1, desc: "Holly's own racer. Good at everything", hidden: true },
];

window.ITEMS = {
  boba:     { name: 'Boba Bowl',        kind: 'Offense', desc: 'Giant tapioca pearl. Rolls straight and bounces off walls.' },
  wasabi:   { name: 'Wasabi Rocket',    kind: 'Offense', desc: 'Homes in on the racer ahead of you. Very spicy.' },
  pachinko: { name: 'Pachinko Fever',   kind: 'Offense', desc: 'Three steel balls fired in a spread.' },
  mochi:    { name: 'Mochi Trap',       kind: 'Trap',    desc: 'Drops a sticky mochi behind you. Gets everyone stuck.' },
  tofu:     { name: 'Stinky Tofu Cloud',kind: 'Trap',    desc: 'Leaves a pungent cloud that slows and blurs anyone inside.' },
  firework: { name: 'Firecracker Strike', kind: 'Offense', desc: 'A festival firework that hunts down the race leader.' },
  daruma:   { name: 'Daruma Guard',     kind: 'Defense', desc: 'Blocks the next hit and knocks rammers aside. Never falls down.' },
  tea:      { name: 'Bubble Tea Boost', kind: 'Boost',   desc: 'Three sugar rushes. Use them one at a time.' },
  cat:      { name: 'Lucky Cat Rush',   kind: 'Defense', desc: 'Golden invincibility and top speed. Ram anyone in your way.' },
  mallet:   { name: 'Mochi Mallet',     kind: 'Offense', desc: 'A giant kine hammer slams down in front of you. Pound!' },
  dragon:   { name: 'Dragon Dance',     kind: 'Offense', desc: 'A festival dragon snakes up the track, flattening everyone in its path.' },
  shuriken: { name: 'Shuriken Storm',   kind: 'Offense', desc: 'Five giant spinning shuriken in a fan. They bounce off walls.' },
  typhoon:  { name: 'Typhoon Season',   kind: 'Offense', desc: 'A roaming typhoon chases the racers ahead and spins them up.' },
  taiko:    { name: 'Taiko Thunder',    kind: 'Offense', desc: 'Three drum beats send shockwaves rolling out around you.' },
  baobomb:  { name: 'Bao Bomb',         kind: 'Offense', desc: 'Lob a giant steamed bun that bursts into a scalding steam blast.' },
  koi:      { name: 'Koinobori Barrage',kind: 'Offense', desc: 'Three carp streamers swim through the air to the racers ahead.' },
  wreath:   { name: 'Holly Wreath Wheel', kind: 'Offense', desc: "Holly's giant rolling wreath. Rolls through everyone it meets." },
  bamboo:   { name: 'Bamboo Barrier',   kind: 'Defense', desc: 'A wall of bamboo trails behind you and soaks up three hits.' },
  umbrella: { name: 'Wagasa Umbrella',  kind: 'Defense', desc: 'A spinning paper umbrella that blocks every item for 8 seconds.' },
  ninja:    { name: 'Ninja Smoke',      kind: 'Defense', desc: 'Vanish in smoke. Items and racers pass right through you.' },
  omamori:  { name: "Holly's Omamori", kind: 'Defense', desc: 'Three lucky charms orbit you. Each one blocks a hit.' },
};
