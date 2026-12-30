/* Design me a food walk: runs entirely in the browser, no API key. */
(() => {
  const AREAS = [
    ['Temple Bar', 53.3455, -6.2645], ['Creative Quarter', 53.3425, -6.2635],
    ["O'Connell St & north city", 53.3498, -6.2603], ['Camden St & Portobello', 53.3340, -6.2650],
    ['Stoneybatter & Smithfield', 53.3500, -6.2820], ['The Liberties', 53.3420, -6.2780],
    ['Grand Canal Dock', 53.3410, -6.2390], ['Ranelagh', 53.3260, -6.2560],
    ['Rathmines', 53.3220, -6.2655], ['Phibsborough', 53.3600, -6.2725],
    ['Drumcondra', 53.3700, -6.2550], ['Ballsbridge', 53.3290, -6.2300],
    ['Clontarf', 53.3640, -6.2050], ['Howth', 53.3880, -6.0660],
    ['Dún Laoghaire', 53.2940, -6.1350], ['Blackrock', 53.3015, -6.1780],
    ['Malahide', 53.4508, -6.1530], ['Dundrum', 53.2900, -6.2430]
  ];
  const RADIUS_KM = 0.9, MAX_LEG_KM = 1.1, STREET_FACTOR = 1.3, KMH = 4.5;
  const minPerStop = stops => stops === 4 ? 21 : 17;
  const SAVOURY = ['Asian', 'Pizza', 'Burgers', 'Mexican', 'Seafood', 'Sandwiches & Deli', 'Fast Food', 'Italian', 'Indian'];
  const text = p => ((p.cu || '') + ' ' + p.n).toLowerCase();
  const MEAL = /potato cake|fish ?cake|rice cake|thai|indian|falafel|lebanese|arab|salad|soup|kebab|chicken|pizza/;
  const isSweet = p => !MEAL.test(text(p)) && (['Bakeries', 'Ice Cream'].includes(p.cat) || /dessert|donut|doughnut|cake|chocolate|crepe|waffle|gelato|ice cream/.test(text(p)));
  const isCoffee = p => p.cat === 'Coffee & Cafes' && !MEAL.test(text(p));
  const brand = p => p.n.toLowerCase().replace(/^(the|cafe|café) /, '').split(/\s+/)[0];
  const isPub = p => p.cat === 'Pubs & Bars';
  const isSavoury = p => !p.fine && !isSweet(p) && (SAVOURY.includes(p.cat) || (p.cat === 'Restaurants & More' && !!p.order));
  const SLOT = {
    coffee: { label: 'warm-up drink', test: isCoffee },
    savoury: { label: 'savoury', test: isSavoury },
    snack: { label: 'snacky & shareable', test: isSavoury },
    drink: { label: 'drink & a nibble', test: isPub, fallback: isCoffee },
    sweet: { label: 'sweet finish', test: isSweet, fallback: isCoffee }
  };

  function bite(p, slot) {
    if (p.order) return { text: p.order.split(/;\s*/).slice(0, 2).join(', or ') + ' (one to share)', sourced: true };
    const t = text(p);
    const rules = [
      [/sushi|japanese/, 'a small sushi plate or gyoza'], [/thai/, 'spring rolls or satay skewers'],
      [/vietnam/, 'summer rolls'], [/korean/, 'Korean fried chicken bites'], [/chinese|dumpling/, 'dumplings'],
      [/ice cream|gelato/, 'one scoop each, then swap'], [/donut|doughnut/, 'one doughnut, cut in half'],
      [/crepe|waffle/, 'one to share'], [/kebab|falafel|lebanese|turkish/, 'falafel or a mezze plate']
    ];
    const hit = rules.find(r => r[0].test(t));
    const byCat = {
      'Asian': 'dumplings or a small plate', 'Pizza': 'a slice, or one small pizza between you',
      'Burgers': 'one burger, halved, or loaded fries', 'Mexican': 'one taco each',
      'Seafood': 'a small chips and something fried to share', 'Sandwiches & Deli': 'half a sandwich each',
      'Fast Food': 'a small side to share', 'Italian': 'arancini or bruschetta', 'Indian': 'samosas or pakoras',
      'Bakeries': 'one pastry to split', 'Ice Cream': 'one scoop each, then swap', 'Pubs & Bars': 'a half pint or a soft drink, plus a snack'
    };
    let s = hit ? hit[1] : byCat[p.cat];
    if (isCoffee(p)) s = slot === 'sweet' ? 'a slice of cake to share' : 'a small coffee or tea, plus something tiny';
    return { text: s || 'something small to share', sourced: false };
  }

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const legKm = (a, b) => hav(a.lat, a.lon, b.lat, b.lon);
  const osmOnly = p => !p.web || p.web.includes('openstreetmap.org');

  /* Stay close to the chosen area first; widen only if it cannot fill every stop. */
  function design(area, stops, veg, noPubs, wantPop) {
    if (wantPop) return designWithin(1.0, area, stops, veg, noPubs, true);
    return designWithin(0.5, area, stops, veg, noPubs) || designWithin(RADIUS_KM, area, stops, veg, noPubs);
  }
  function designWithin(radius, area, stops, veg, noPubs, wantPop) {
    const pool = DATA.places.filter(p => hav(p.lat, p.lon, area[1], area[2]) <= radius && (!veg || p.veg === true) && !(noPubs && isPub(p)));
    const plan = stops === 5 ? ['coffee', 'savoury', 'snack', 'drink', 'sweet'] : ['coffee', 'savoury', 'snack', 'sweet'];
    const options = plan.map(s => {
      const main = pool.filter(SLOT[s].test);
      return main.length ? main : (SLOT[s].fallback ? pool.filter(SLOT[s].fallback) : []);
    });
    if (options.some(o => !o.length)) return null;
    let best = null, bestScore = Infinity;
    for (let i = 0; i < (wantPop ? 3000 : 250); i++) {
      const route = []; let km = 0, ok = true;
      for (let j = 0; j < plan.length; j++) {
        const prev = route[j - 1];
        const near = options[j].filter(p =>
          !route.some(r => brand(r) === brand(p)) &&
          (!prev || legKm(prev, p) <= MAX_LEG_KM) &&
          !(plan[j] === 'snack' && p.cat === route[j - 1].cat));
        if (!near.length) { ok = false; break; }
        const p = pick(near);
        if (prev) km += legKm(prev, p);
        route.push(p);
      }
      if (!ok || (wantPop && !route.some(p => p.pop))) continue;
      /* Prefer 1-2 km in total, and places with a real website, hours, or a sourced dish. */
      const target = Math.abs(km - 1.3);
      const evidence = route.reduce((n, p) => n + (osmOnly(p) ? 0 : 1) + (p.hours ? 0.5 : 0) + (p.order && !p.pop ? 4 : 0), 0);
      const score = target * 2 - evidence * 0.35 + Math.random() * 0.8;
      if (score < bestScore) { bestScore = score; best = { route, plan, km }; }
    }
    return best;
  }

  const css = document.createElement('style');
  css.textContent = `
    .walkbtn{display:block;width:100%;margin:12px 0 2px;padding:12px;background:var(--mustard);font-family:Caveat,cursive;font-size:27px;font-weight:700;color:var(--ink)}
    dialog.walk{width:min(560px,calc(100vw - 20px));max-height:92dvh;overflow-y:auto;padding:18px;color:var(--ink);background:var(--paper);font-family:"Patrick Hand",cursive;font-size:17px}
    dialog.walk::backdrop{background:rgba(34,32,27,.55)}
    dialog.walk h2{font-family:Caveat,cursive;font-size:36px;line-height:1;margin:0 44px 6px 0}
    .walkpin{background:var(--red)!important;color:#fff!important}
    .walkclose{position:absolute;right:14px;top:12px;width:44px;height:44px;font-size:24px;background:none;border:0}
    .walkgrid{display:grid;grid-template-columns:2fr 1fr;gap:10px;margin:10px 0 4px}
    .walkgo{width:100%;padding:12px;margin-top:8px;background:var(--red);color:#fff;font-size:20px}
    .walksum{font-family:Caveat,cursive;font-size:25px;font-weight:700;margin:16px 0 6px}
    .stop{display:flex;gap:12px;padding:12px 0;border-top:2px dashed var(--ink)}
    .stopnum{flex:0 0 38px;height:38px;border:2px solid var(--ink);border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--mustard);font-family:Caveat,cursive;font-size:24px;font-weight:700}
    .stop h3{font-family:Caveat,cursive;font-size:27px;line-height:1;margin:2px 0}
    .stop small,.walknote{color:var(--muted);font-size:14px}
    .stop a,.walklinks a{color:var(--red);font-weight:bold}
    .walklinks{display:flex;flex-wrap:wrap;gap:16px;margin:12px 0;align-items:center}
    .walklinks button{padding:8px 14px;font-size:17px}`;
  document.head.append(css);

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'walkbtn hand'; btn.textContent = 'Design me a food walk';
  document.querySelector('.controls .searchrow').after(btn);

  const dlg = document.createElement('dialog');
  dlg.className = 'walk hand'; dlg.setAttribute('aria-labelledby', 'walkTitle');
  dlg.innerHTML = `<button type="button" class="walkclose" aria-label="Close">×</button>
    <h2 id="walkTitle">Design me a food walk</h2>
    <div>Small bites, short strolls. A bit sweet, a bit savoury.</div>
    <div class="walkgrid">
      <label>Where?<select id="walkArea">${AREAS.map((a, i) => `<option value="${i}">${esc(a[0])}</option>`).join('')}</select></label>
      <label>Stops<select id="walkStops"><option>5</option><option>4</option></select></label>
    </div>
    <label class="tog"><input type="checkbox" id="walkVeg"> only places tagged veggie-friendly</label>
    <label class="tog"><input type="checkbox" id="walkNoPub"> skip pubs and bars</label>
    <label class="tog"><input type="checkbox" id="walkPop"> include a pop-up (check its days)</label>
    <button type="button" class="walkgo hand" id="walkGo">Shuffle walk</button>
    <div id="walkOut" aria-live="polite"></div>`;
  document.body.append(dlg);

  let layer = null;
  function draw(route) {
    if (layer) map.removeLayer(layer);
    layer = L.layerGroup().addTo(map);
    const pts = route.map(p => [p.lat, p.lon]);
    L.polyline(pts, { color: '#d64541', weight: 4, dashArray: '8 9' }).addTo(layer);
    route.forEach((p, i) => L.marker(pts[i], {
      zIndexOffset: 1000,
      icon: L.divIcon({ className: '', html: `<div class="clusterpin walkpin">${i + 1}</div>`, iconSize: [38, 38] })
    }).bindPopup(popupHtml(p)).addTo(layer));
    map.fitBounds(L.latLngBounds(pts), { padding: [45, 45] });
  }

  function render() {
    const area = AREAS[+$('walkArea').value], stops = +$('walkStops').value;
    const w = design(area, stops, $('walkVeg').checked, $('walkNoPub').checked, $('walkPop').checked);
    if (!w) {
      $('walkOut').innerHTML = `<p class="walksum">Not enough spots for that one</p><p>Try 4 stops, another area, or fewer filters. For pop-ups, try Stoneybatter or Grand Canal Dock. Veggie info is missing for most places, so that filter is strict.</p>`;
      return;
    }
    const walkMin = Math.round(w.km * STREET_FACTOR / KMH * 60);
    const total = Math.round((walkMin + stops * minPerStop(stops)) / 5) * 5;
    const pt = p => p.lat + ',' + p.lon, r = w.route;
    const gmaps = 'https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=' + pt(r[0]) +
      '&destination=' + pt(r[r.length - 1]) + '&waypoints=' + encodeURIComponent(r.slice(1, -1).map(pt).join('|'));
    $('walkOut').innerHTML = `<p class="walksum">${esc(area[0])}: about ${Math.floor(total / 60)}h ${total % 60}m, roughly ${(w.km * STREET_FACTOR).toFixed(1)} km</p>` +
      r.map((p, i) => {
        const b = bite(p, w.plan[i]);
        const next = r[i + 1] ? `<br><small>then about ${Math.max(1, Math.round(legKm(p, r[i + 1]) * STREET_FACTOR / KMH * 60))} min walk</small>` : '';
        return `<div class="stop"><div class="stopnum">${i + 1}</div><div>
          <small>${SLOT[w.plan[i]].label}${p.pop ? ' · pop-up' : ''}</small><h3>${esc(p.n)}</h3>
          <div><strong>${b.sourced ? 'Order' : 'Look for'}:</strong> ${esc(b.text)}</div>
          <small>${esc(p.addr || p.hood || 'Dublin')}${p.hours ? ' · ' + esc(p.hours) : ' · hours not listed'}</small><br>
          <a href="${esc(p.web || p.src)}" target="_blank" rel="noopener">${linkLabel(p)} ↗</a>${next}</div></div>`;
      }).join('') +
      `<div class="walklinks"><a href="${gmaps}" target="_blank" rel="noopener">Walking directions ↗</a>
        <button type="button" class="hand" id="walkAgain">Shuffle</button><button type="button" class="hand" id="walkMap">See on map</button></div>
      <p class="walknote">"Look for" is a guess from the type of food, not the menu. Times are estimates, and the dashed line on the map is a straight line between stops, so use the walking directions. Check opening hours before you set off.</p>`;
    draw(r);
    $('walkAgain').onclick = render;
    $('walkMap').onclick = () => {
      dlg.close(); $('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
      map.invalidateSize(); map.fitBounds(L.latLngBounds(r.map(p => [p.lat, p.lon])), { padding: [45, 45] });
    };
  }

  btn.onclick = () => { if (DATA) { dlg.showModal(); render(); } };
  dlg.querySelector('.walkclose').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $('walkGo').onclick = render;
  ['walkArea', 'walkStops', 'walkVeg', 'walkNoPub', 'walkPop'].forEach(id => $(id).addEventListener('change', render));
  window.foodWalk = { AREAS, design, bite, minPerStop };
})();
