'use strict';

// One read-only boundary to CURRENT records. No store, history, revisions or award logic.
window.dayGemRecords = (() => {
  let readCurrent = null;
  const dayFormat=new Intl.DateTimeFormat('en-US',{timeZone:'America/Mexico_City',year:'numeric',month:'2-digit',day:'2-digit'});
  function civilDay(value = new Date()) {
    const parts = dayFormat.formatToParts(new Date(value));
    const pick = type => parts.find(p => p.type === type).value;
    return pick('year') + '-' + pick('month') + '-' + pick('day');
  }
  function validDay(day) { return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0,10) === day; }
  function changed() { window.dispatchEvent(new Event('gamify-records-changed')); }
  function connect(reader,{notify=true}={}) {
    if (reader !== null && typeof reader !== 'function') throw new TypeError('La fuente debe ser una función de lectura o null');
    readCurrent = reader;if(notify)changed();
  }
  function project({start,end,categoryIds},current,sourceAvailable=true){
    if (!validDay(start) || !validDay(end) || start > end) throw new TypeError('Periodo civil inválido');
    const categories = Object.fromEntries(categoryIds.map(id => [id, { normal:0, gold:0, days:{} }]));
    const totals = { normal:0, gold:0 }, unique = new Map();
    if (!Array.isArray(current)) throw new TypeError('La fuente de registros actuales debe devolver un array');
    // The provider owns stable record IDs. Reading the same ID twice never duplicates it.
    for (const row of current) if (row && typeof row.id === 'string' && row.id) unique.set(row.id, row);
    let uncategorizedGold = 0;
    for (const row of unique.values()) {
      if (row.type !== 'normal' && row.type !== 'gold') continue;
      let day;
      try { day = validDay(row.day) ? row.day : row.occurredAt ? civilDay(row.occurredAt) : null; } catch { continue; }
      if (!day || day < start || day > end) continue;
      const category = Object.hasOwn(categories, row.categoryId) ? categories[row.categoryId] : null;
      if (!category&&(row.type==='normal'||row.categoryId))continue;
      const origin = { id:row.id, actionDescription:typeof row.actionDescription === 'string' ? row.actionDescription : '', criterionDescription:typeof row.criterionDescription === 'string' ? row.criterionDescription : '' };
      if (!category) { totals.gold++; uncategorizedGold++; continue; }
      const cell = category.days[day] ||= { normal:[], gold:[] };
      if (row.type === 'normal') {
        if (!cell.normal.length) { category.normal++; totals.normal++; }
        cell.normal.push(origin);
      } else { cell.gold.push(origin); category.gold++; totals.gold++; }
    }
    return {start,end,totals,categories,uncategorizedGold,sourceAvailable};
  }
  async function readPeriod(period){
    return project(period,readCurrent?await readCurrent(period):[],Boolean(readCurrent));
  }
  return {civilDay,validDay,connect,changed,readPeriod,project,get sourceAvailable(){return Boolean(readCurrent);}};
})();
